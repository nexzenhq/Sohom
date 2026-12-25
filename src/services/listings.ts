import { storage } from "@/services/storage";
import type {
	ActivityEntry,
	FoodListing,
	FoodTag,
	GeoPoint,
	QueuedMutation,
	UserStats,
} from "@/types/food";

const EARTH_RADIUS_KM = 6371;
const DEFAULT_TTL_MS = 60 * 60 * 1000;
const EXTEND_TTL_MS = 30 * 60 * 1000;
/** An expired broadcast can be renewed for this long. Older food should be posted fresh. */
const RENEW_WINDOW_MS = 2 * 60 * 60 * 1000;

const toRad = (deg: number): number => {
	return (deg * Math.PI) / 180;
};

/**
 * Computes great-circle distance in kilometers between two coordinates.
 */
const haversineDistanceKm = (a: GeoPoint, b: GeoPoint): number => {
	const dLat = toRad(b.latitude - a.latitude);
	const dLon = toRad(b.longitude - a.longitude);
	const lat1 = toRad(a.latitude);
	const lat2 = toRad(b.latitude);

	const h =
		Math.sin(dLat / 2) * Math.sin(dLat / 2) +
		Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

	return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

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
	listNearby: (origin: GeoPoint, radiusKm: number) => Promise<FoodListing[]>;
	/** The user's live broadcast, or a recently expired one they can still renew. */
	getCurrentBroadcastForUser: (username: string) => Promise<FoodListing | null>;
	getStatsForUser: (username: string) => Promise<UserStats>;
	getRecentActivity: (limit?: number) => Promise<ActivityEntry[]>;
	resetDemoListings: (origin?: GeoPoint | null) => Promise<FoodListing[]>;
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
	/** Listings the user claimed from whose pickup window is still open, soonest first. */
	getClaimsForUser: (username: string) => Promise<FoodListing[]>;
	/** Dev only, like resetDemoListings: expires a live broadcast now to test renewing. */
	expireBroadcastNow: (id: string) => Promise<FoodListing | null>;
}

const buildSeedListings = (origin: GeoPoint): FoodListing[] => {
	const now = Date.now();
	return [
		{
			id: "seed-community-kitchen",
			title: "Community Kitchen Meals",
			description: "Warm rice & curry boxes ready for pickup.",
			servings: 12,
			remainingServings: 8,
			serverName: "chef_rahim",
			location: {
				latitude: origin.latitude + 0.0022,
				longitude: origin.longitude + 0.0018,
			},
			status: "active",
			createdAt: now - 10 * 60 * 1000,
			expiresAt: now + 90 * 60 * 1000,
			claimedBy: [],
			tags: ["halal"],
		},
		{
			id: "seed-local-share",
			title: "Local Food Share",
			description: "Fresh sandwiches and fruit packs.",
			servings: 6,
			remainingServings: 4,
			serverName: "maya_kitchen",
			location: {
				latitude: origin.latitude - 0.0019,
				longitude: origin.longitude + 0.0025,
			},
			status: "active",
			createdAt: now - 15 * 60 * 1000,
			expiresAt: now + 60 * 60 * 1000,
			claimedBy: [],
			tags: ["veg", "sealed"],
		},
	];
};

/** Paused listings expire too: food on hold is still past its pickup window. */
const normalizeExpiry = (listings: FoodListing[], now: number): FoodListing[] => {
	return listings.map((item) => {
		if (isLive(item) && item.expiresAt <= now) {
			return { ...item, status: "expired" };
		}
		return item;
	});
};

let queue: Promise<unknown> = Promise.resolve();

/**
 * Runs storage tasks one at a time. AsyncStorage has no transactions, so two
 * overlapping read-modify-writes would otherwise lose one of the changes.
 * Tasks must not call `serial` themselves, or they wait on their own turn.
 */
const serial = <T>(task: () => Promise<T>): Promise<T> => {
	const run = queue.then(task, task);
	queue = run.catch(() => undefined);
	return run;
};

/** Listings with expiry applied. Reads never write, except to seed an empty store. */
const loadListings = async (seedOrigin?: GeoPoint): Promise<FoodListing[]> => {
	let stored = await storage.getListings();
	if (stored.length === 0 && seedOrigin) {
		stored = buildSeedListings(seedOrigin);
		await storage.setListings(stored);
	}
	return normalizeExpiry(stored, Date.now());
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

/** Local AsyncStorage mock. Swap in a real backend behind the same interface. */
export const listingsRepository: ListingsRepository = {
	listNearby: (origin, radiusKm) =>
		serial(async () => {
			const all = await loadListings(origin);
			return all
				.filter(isLive)
				.map((item) => ({
					...item,
					distanceKm: haversineDistanceKm(origin, item.location),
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
				servingsClaimed += item.claimedBy.filter((c) => c === username).length;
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

	resetDemoListings: (origin) =>
		serial(async () => {
			await storage.clearCachedListingsData();
			if (!origin) return [];
			const seeded = buildSeedListings(origin);
			await storage.setListings(seeded);
			return seeded;
		}),

	createBroadcast: (input) =>
		serial(async () => {
			const now = Date.now();
			const all = await loadListings(input.location);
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
				claimedBy: [],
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
			(item) => {
				if (item.status !== "active" || item.remainingServings <= 0) return null;
				const remaining = item.remainingServings - 1;
				return {
					...item,
					remainingServings: remaining,
					status: remaining === 0 ? "claimed" : "active",
					claimedBy: [...item.claimedBy, claimerName],
				};
			},
			{ type: "claim", payload: { listingId: id, claimerName } },
		),

	cancelClaim: (id, claimerName) =>
		updateListing(
			id,
			(item, now) => {
				const index = item.claimedBy.lastIndexOf(claimerName);
				if (index === -1 || item.expiresAt <= now) return null;
				return {
					...item,
					remainingServings: item.remainingServings + 1,
					// A fully claimed listing goes live again; a paused one stays paused.
					status: item.status === "claimed" ? "active" : item.status,
					claimedBy: item.claimedBy.filter((_, i) => i !== index),
				};
			},
			{ type: "unclaim", payload: { listingId: id, claimerName } },
		),

	getClaimsForUser: (username) =>
		serial(async () => {
			const now = Date.now();
			const all = await loadListings();
			return all
				.filter((item) => item.expiresAt > now && item.claimedBy.includes(username))
				.sort((a, b) => a.expiresAt - b.expiresAt);
		}),

	expireBroadcastNow: (id) =>
		updateListing(
			id,
			(item, now) =>
				isLive(item) ? { ...item, status: "expired", expiresAt: now } : null,
			null,
		),
};
