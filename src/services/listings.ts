import { distanceKm } from "@/lib/geo";
import { newPin } from "@/lib/pickup-code";
import { apiRequest, isRemoteApiEnabled } from "@/services/api";
import { buildDemoListings, isDemoListing } from "@/services/demo-data";
import { serial, storage } from "@/services/storage";
import type {
	ActivityEntry,
	Claim,
	FoodListing,
	FoodTag,
	GeoPoint,
	QueuedMutation,
	UserStats,
} from "@/types/food";

const DEFAULT_TTL_MS = 60 * 60 * 1000;
const EXTEND_TTL_MS = 30 * 60 * 1000;
/** An expired broadcast can be renewed for this long. Older food should be posted fresh. */
const RENEW_WINDOW_MS = 2 * 60 * 60 * 1000;

/** Live listings are on the map (active or paused) and still count down to expiry. */
export const isLive = (listing: FoodListing): boolean =>
	listing.status === "active" || listing.status === "paused";

/** Expired recently with servings left, so the server can renew it in one tap. */
const isRenewable = (listing: FoodListing, now: number): boolean =>
	listing.status === "expired" &&
	listing.remainingServings > 0 &&
	now - listing.expiresAt <= RENEW_WINDOW_MS;

/** What a server can write about their meal, when posting or editing it. */
export interface BroadcastDetails {
	title: string;
	description: string;
	servings: number;
	tags: FoodTag[];
}

export interface CreateBroadcastInput extends BroadcastDetails {
	serverName: string;
	location: GeoPoint;
	ttlMs?: number;
}

export interface ListingsRepository {
	/** `viewer` only matters to the local mock, which seeds demo data for them. */
	listNearby: (
		origin: GeoPoint,
		radiusKm: number,
		viewer: string | null,
	) => Promise<FoodListing[]>;
	/** The user's live broadcast, or a recently expired one they can still renew. */
	getCurrentBroadcastForUser: (username: string) => Promise<FoodListing | null>;
	getStatsForUser: (username: string) => Promise<UserStats>;
	getRecentActivity: (limit?: number) => Promise<ActivityEntry[]>;
	resetDemoListings: (
		origin: GeoPoint | null,
		viewer: string | null,
	) => Promise<FoodListing[]>;
	createBroadcast: (input: CreateBroadcastInput) => Promise<FoodListing>;
	/** Edits a live broadcast. Servings never drop below what was already claimed. */
	updateBroadcast: (id: string, details: BroadcastDetails) => Promise<FoodListing | null>;
	extendBroadcast: (id: string, extraMs?: number) => Promise<FoodListing | null>;
	/** Brings an expired broadcast back for a fresh pickup window. */
	renewBroadcast: (id: string) => Promise<FoodListing | null>;
	setBroadcastPaused: (id: string, paused: boolean) => Promise<FoodListing | null>;
	claimListing: (id: string, claimerName: string) => Promise<FoodListing | null>;
	/** Gives one of the user's claimed servings back. */
	cancelClaim: (id: string, claimerName: string) => Promise<FoodListing | null>;
	/** Listings where the user still has a serving to pick up, soonest window first. */
	getClaimsForUser: (username: string) => Promise<FoodListing[]>;
	/**
	 * The server confirms handoffs by PIN (typed, or several from a scanned QR).
	 * Returns null when no waiting claim matches, so a wrong PIN changes nothing.
	 */
	confirmPickup: (
		id: string,
		serverName: string,
		pins: string[],
	) => Promise<FoodListing | null>;
	/** Dev only, like resetDemoListings: expires a live broadcast now to test renewing. */
	expireBroadcastNow: (id: string) => Promise<FoodListing | null>;
}

/** Paused listings expire too: food on hold is still past its pickup window. */
const normalizeExpiry = (listings: FoodListing[], now: number): FoodListing[] => {
	return listings.map((item) => {
		if (isLive(item) && item.expiresAt <= now) {
			return { ...item, status: "expired" };
		}
		return item;
	});
};

/** Listings saved before PIN handoffs stored claimers as a plain name list. */
type StoredListing = FoodListing & { claimedBy?: string[] };

const upgradeClaims = (item: StoredListing): FoodListing => {
	if (item.claims) return item;
	const claims: Claim[] = [];
	for (const [i, claimer] of (item.claimedBy ?? []).entries()) {
		claims.push({
			id: `${item.id}-legacy-${i}`,
			claimer,
			pin: newPin(claims.map((c) => c.pin)),
			pickedUpAt: null,
		});
	}
	const { claimedBy: _legacy, ...rest } = item;
	return { ...rest, claims };
};

/** True while this person still has a serving to pick up here. */
const isWaitingFor = (claim: Claim, username: string) =>
	claim.claimer === username && claim.pickedUpAt === null;

/** Where and for whom to seed demo data when the store is empty. */
interface DemoSeed {
	origin: GeoPoint;
	viewer: string | null;
}

/** Demo meals count as "around you" within this distance. */
const DEMO_RADIUS_KM = 1.5;

/**
 * Adds demo listings when none are live near `seed.origin`, keeping the user's own.
 * Their demo broadcast is left out if they already have a real one live.
 */
const withDemoListings = (stored: FoodListing[], seed: DemoSeed, now: number) => {
	const live = normalizeExpiry(stored, now);
	const hasDemoNearby = live.some(
		(item) =>
			isDemoListing(item) &&
			isLive(item) &&
			distanceKm(seed.origin, item.location) <= DEMO_RADIUS_KM,
	);
	if (hasDemoNearby) return null;

	const ownLive = live.some((item) => item.serverName === seed.viewer && isLive(item));
	const demo = buildDemoListings(seed.origin, seed.viewer).filter(
		(item) => !(ownLive && item.serverName === seed.viewer),
	);
	// Real listings stay first, so a real broadcast still counts as the user's current one.
	return [...stored.filter((item) => !isDemoListing(item)), ...demo];
};

/**
 * Listings with expiry applied. Reads never write, except to seed demo data: into an
 * empty store, and in dev builds whenever no demo meals are live nearby, so the app
 * always has something to test against.
 */
const loadListings = async (seed?: DemoSeed): Promise<FoodListing[]> => {
	const now = Date.now();
	let stored = ((await storage.getListings()) as StoredListing[]).map(upgradeClaims);
	const seeded =
		seed && (stored.length === 0 || __DEV__) ? withDemoListings(stored, seed, now) : null;
	if (seeded) {
		stored = seeded;
		await storage.setListings(stored);
	}
	return normalizeExpiry(stored, now);
};

/**
 * Applies `change` to one listing, saves it and logs `mutation` (null skips the log).
 * `change` returns null to refuse, which leaves storage untouched.
 */
const updateListing = (
	id: string,
	change: (item: FoodListing, now: number) => FoodListing | null,
	mutation: Pick<QueuedMutation, "type" | "payload"> | null,
): Promise<FoodListing | null> =>
	serial(async () => {
		const now = Date.now();
		const all = await loadListings();
		const current = all.find((item) => item.id === id);
		const updated = current ? change(current, now) : null;
		if (!updated) return null;

		await storage.setListings(all.map((item) => (item.id === id ? updated : item)));
		if (mutation) {
			await storage.enqueueMutation({ id: `mut-${now}`, createdAt: now, ...mutation });
		}
		return updated;
	});

/** Local AsyncStorage mock used when `EXPO_PUBLIC_API_URL` is unset. */
const localListingsRepository: ListingsRepository = {
	listNearby: (origin, radiusKm, viewer) =>
		serial(async () => {
			const all = await loadListings({ origin, viewer });
			return all
				.filter(isLive)
				.map((item) => ({
					...item,
					distanceKm: distanceKm(origin, item.location),
				}))
				.filter((item) => item.distanceKm <= radiusKm)
				.sort((a, b) => a.distanceKm - b.distanceKm);
		}),

	getCurrentBroadcastForUser: (username) =>
		serial(async () => {
			const now = Date.now();
			const all = await loadListings();
			// Listings are stored newest first, so this finds the latest one.
			const match = all.find(
				(item) =>
					item.serverName === username && (isLive(item) || isRenewable(item, now)),
			);
			return match ?? null;
		}),

	getStatsForUser: (username) =>
		serial(async () => {
			const all = await loadListings();
			let mealsShared = 0;
			let servingsClaimed = 0;
			let activeBroadcasts = 0;

			for (const item of all) {
				if (item.serverName === username) {
					mealsShared += item.servings - item.remainingServings;
					if (isLive(item)) activeBroadcasts += 1;
				}
				servingsClaimed += item.claims.filter((c) => c.claimer === username).length;
			}

			return { mealsShared, servingsClaimed, activeBroadcasts };
		}),

	getRecentActivity: (limit = 4) =>
		serial(async () => {
			const [mutations, allListings] = await Promise.all([
				storage.getQueuedMutations(),
				loadListings(),
			]);
			const titleById = new Map(allListings.map((l) => [l.id, l.title]));

			return [...mutations]
				.sort((a, b) => b.createdAt - a.createdAt)
				.slice(0, limit)
				.map((m) => ({
					id: m.id,
					type: m.type,
					timestamp: m.createdAt,
					title: titleById.get(String(m.payload.listingId ?? "")) ?? null,
				}));
		}),

	resetDemoListings: (origin, viewer) =>
		serial(async () => {
			await storage.clearCachedListingsData();
			if (!origin) return [];
			const seeded = buildDemoListings(origin, viewer);
			await storage.setListings(seeded);
			return seeded;
		}),

	createBroadcast: (input) =>
		serial(async () => {
			const now = Date.now();
			const all = await loadListings({ origin: input.location, viewer: null });
			const servings = Math.max(1, Math.round(input.servings));
			const created: FoodListing = {
				id: `broadcast-${now}`,
				title: input.title.trim() || "Fresh Food Available",
				description: input.description.trim(),
				servings,
				remainingServings: servings,
				serverName: input.serverName,
				location: input.location,
				status: "active",
				createdAt: now,
				expiresAt: now + (input.ttlMs ?? DEFAULT_TTL_MS),
				claims: [],
				tags: input.tags,
			};
			await storage.setListings([created, ...all]);
			await storage.enqueueMutation({
				id: `mut-${now}`,
				type: "create",
				payload: { listingId: created.id },
				createdAt: now,
			});
			return created;
		}),

	updateBroadcast: (id, details) =>
		updateListing(
			id,
			(item) => {
				if (!isLive(item)) return null;
				const claimed = item.servings - item.remainingServings;
				const servings = Math.max(Math.round(details.servings), claimed, 1);
				const remaining = servings - claimed;
				return {
					...item,
					title: details.title.trim() || item.title,
					description: details.description.trim(),
					servings,
					remainingServings: remaining,
					status: remaining === 0 ? "claimed" : item.status,
					tags: details.tags,
				};
			},
			{ type: "edit", payload: { listingId: id } },
		),

	extendBroadcast: (id, extraMs = EXTEND_TTL_MS) =>
		updateListing(
			id,
			(item, now) =>
				isLive(item)
					? { ...item, expiresAt: Math.max(item.expiresAt, now) + extraMs }
					: null,
			{ type: "extend", payload: { listingId: id, extraMs } },
		),

	renewBroadcast: (id) =>
		updateListing(
			id,
			(item, now) =>
				isRenewable(item, now)
					? { ...item, status: "active", expiresAt: now + DEFAULT_TTL_MS }
					: null,
			{ type: "renew", payload: { listingId: id } },
		),

	setBroadcastPaused: (id, paused) =>
		updateListing(
			id,
			(item) => (isLive(item) ? { ...item, status: paused ? "paused" : "active" } : null),
			{ type: paused ? "pause" : "resume", payload: { listingId: id } },
		),

	claimListing: (id, claimerName) =>
		updateListing(
			id,
			(item, now) => {
				if (item.status !== "active" || item.remainingServings <= 0) return null;
				const remaining = item.remainingServings - 1;
				const claim: Claim = {
					id: `claim-${now}`,
					claimer: claimerName,
					pin: newPin(item.claims.map((c) => c.pin)),
					pickedUpAt: null,
				};
				return {
					...item,
					remainingServings: remaining,
					status: remaining === 0 ? "claimed" : "active",
					claims: [...item.claims, claim],
				};
			},
			{ type: "claim", payload: { listingId: id, claimerName } },
		),

	cancelClaim: (id, claimerName) =>
		updateListing(
			id,
			(item, now) => {
				// Only a serving that hasn't been handed over yet can be given back.
				const index = item.claims.findLastIndex((c) => isWaitingFor(c, claimerName));
				if (index === -1 || item.expiresAt <= now) return null;
				return {
					...item,
					remainingServings: item.remainingServings + 1,
					// A fully claimed listing goes live again; a paused one stays paused.
					status: item.status === "claimed" ? "active" : item.status,
					claims: item.claims.filter((_, i) => i !== index),
				};
			},
			{ type: "unclaim", payload: { listingId: id, claimerName } },
		),

	getClaimsForUser: (username) =>
		serial(async () => {
			const now = Date.now();
			const all = await loadListings();
			return all
				.filter(
					(item) =>
						item.expiresAt > now && item.claims.some((c) => isWaitingFor(c, username)),
				)
				.sort((a, b) => a.expiresAt - b.expiresAt);
		}),

	confirmPickup: (id, serverName, pins) =>
		updateListing(
			id,
			(item, now) => {
				if (item.serverName !== serverName) return null;
				const matches = (c: Claim) => c.pickedUpAt === null && pins.includes(c.pin);
				if (!item.claims.some(matches)) return null;
				return {
					...item,
					claims: item.claims.map((c) => (matches(c) ? { ...c, pickedUpAt: now } : c)),
				};
			},
			{ type: "pickup", payload: { listingId: id } },
		),

	expireBroadcastNow: (id) =>
		updateListing(
			id,
			(item, now) =>
				isLive(item) ? { ...item, status: "expired", expiresAt: now } : null,
			null,
		),
};

/** Self-hosted Raspberry Pi Rust API client (`sohom-api`). */
const remoteListingsRepository: ListingsRepository = {
	listNearby: (origin, radiusKm) => {
		const params = new URLSearchParams({
			lat: String(origin.latitude),
			lng: String(origin.longitude),
			radiusKm: String(radiusKm),
		});
		return apiRequest<FoodListing[]>(`/v1/listings/nearby?${params.toString()}`);
	},

	getCurrentBroadcastForUser: () =>
		apiRequest<FoodListing | null>("/v1/listings/mine/current"),

	getStatsForUser: () => apiRequest<UserStats>("/v1/listings/mine/stats"),

	getRecentActivity: (limit = 4) =>
		apiRequest<ActivityEntry[]>(`/v1/listings/activity?limit=${limit}`),

	resetDemoListings: async () => [],

	createBroadcast: (input) =>
		apiRequest<FoodListing>("/v1/listings", {
			method: "POST",
			body: {
				title: input.title,
				description: input.description,
				servings: input.servings,
				tags: input.tags,
				location: input.location,
				ttlMs: input.ttlMs,
			},
		}),

	updateBroadcast: (id, details) =>
		apiRequest<FoodListing | null>(`/v1/listings/${encodeURIComponent(id)}`, {
			method: "PATCH",
			body: details,
		}),

	extendBroadcast: (id, extraMs) =>
		apiRequest<FoodListing | null>(`/v1/listings/${encodeURIComponent(id)}/extend`, {
			method: "POST",
			body: extraMs ? { extraMs } : {},
		}),

	renewBroadcast: (id) =>
		apiRequest<FoodListing | null>(`/v1/listings/${encodeURIComponent(id)}/renew`, {
			method: "POST",
		}),

	setBroadcastPaused: (id, paused) =>
		apiRequest<FoodListing | null>(`/v1/listings/${encodeURIComponent(id)}/pause`, {
			method: "POST",
			body: { paused },
		}),

	claimListing: (id) =>
		apiRequest<FoodListing | null>(`/v1/listings/${encodeURIComponent(id)}/claim`, {
			method: "POST",
		}),

	cancelClaim: (id) =>
		apiRequest<FoodListing | null>(
			`/v1/listings/${encodeURIComponent(id)}/cancel-claim`,
			{ method: "POST" },
		),

	getClaimsForUser: () => apiRequest<FoodListing[]>("/v1/listings/mine/claims"),

	confirmPickup: (id, _serverName, pins) =>
		apiRequest<FoodListing | null>(
			`/v1/listings/${encodeURIComponent(id)}/confirm-pickup`,
			{
				method: "POST",
				body: { pins },
			},
		),

	expireBroadcastNow: (id) =>
		apiRequest<FoodListing | null>(`/v1/listings/${encodeURIComponent(id)}/expire-now`, {
			method: "POST",
		}),
};

export const listingsRepository: ListingsRepository = isRemoteApiEnabled
	? remoteListingsRepository
	: localListingsRepository;
