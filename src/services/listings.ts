import { storage } from "@/services/storage";
import {
	ActivityEntry,
	FoodListing,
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

export interface CreateBroadcastInput {
	title: string;
	description: string;
	servings: number;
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
	extendBroadcast: (id: string, extraMs?: number) => Promise<FoodListing | null>;
	/** Brings an expired broadcast back for a fresh pickup window. */
	renewBroadcast: (id: string) => Promise<FoodListing | null>;
	setBroadcastPaused: (id: string, paused: boolean) => Promise<FoodListing | null>;
	claimListing: (id: string, claimerName: string) => Promise<FoodListing | null>;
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

class LocalListingsRepository implements ListingsRepository {
	private async loadNormalized(seedOrigin?: GeoPoint): Promise<FoodListing[]> {
		const now = Date.now();
		let stored = await storage.getListings();
		if (stored.length === 0 && seedOrigin) {
			stored = buildSeedListings(seedOrigin);
			await storage.setListings(stored);
		}
		const normalized = normalizeExpiry(stored, now);
		await storage.setListings(normalized);
		return normalized;
	}

	/**
	 * Applies `change` to one listing and logs the mutation.
	 * `change` returns null to refuse, which leaves storage untouched.
	 */
	private async updateListing(
		id: string,
		change: (item: FoodListing, now: number) => FoodListing | null,
		mutation: Pick<QueuedMutation, "type" | "payload">,
	): Promise<FoodListing | null> {
		const now = Date.now();
		const all = await this.loadNormalized();
		const current = all.find((item) => item.id === id);
		const updated = current ? change(current, now) : null;
		if (!updated) return null;

		await storage.setListings(all.map((item) => (item.id === id ? updated : item)));
		await storage.enqueueMutation({ id: `mut-${now}`, createdAt: now, ...mutation });
		return updated;
	}

	async listNearby(origin: GeoPoint, radiusKm: number): Promise<FoodListing[]> {
		const all = await this.loadNormalized(origin);
		return all
			.filter(isLive)
			.map((item) => ({
				...item,
				distanceKm: haversineDistanceKm(origin, item.location),
			}))
			.filter((item) => (item.distanceKm ?? 0) <= radiusKm)
			.sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
	}

	async getCurrentBroadcastForUser(username: string): Promise<FoodListing | null> {
		const now = Date.now();
		const all = await this.loadNormalized();
		// Listings are stored newest first, so this finds the latest one.
		const match = all.find(
			(item) => item.serverName === username && (isLive(item) || isRenewable(item, now)),
		);
		return match ?? null;
	}

	async getStatsForUser(username: string): Promise<UserStats> {
		const all = await this.loadNormalized();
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
	}

	async getRecentActivity(limit = 4): Promise<ActivityEntry[]> {
		const [mutations, allListings] = await Promise.all([
			storage.getQueuedMutations(),
			this.loadNormalized(),
		]);
		const titleById = new Map(allListings.map((l) => [l.id, l.title]));

		const formatMutation = (m: QueuedMutation): ActivityEntry => {
			const listingId = String(m.payload.listingId ?? "");
			const title = titleById.get(listingId) ?? "Food drop";
			switch (m.type) {
				case "create":
					return {
						id: m.id,
						type: m.type,
						timestamp: m.createdAt,
						label: `Broadcasted: ${title}`,
					};
				case "extend":
					return {
						id: m.id,
						type: m.type,
						timestamp: m.createdAt,
						label: `Extended +30m: ${title}`,
					};
				case "renew":
					return {
						id: m.id,
						type: m.type,
						timestamp: m.createdAt,
						label: `Renewed for 1 hr: ${title}`,
					};
				case "pause":
					return {
						id: m.id,
						type: m.type,
						timestamp: m.createdAt,
						label: `Paused: ${title}`,
					};
				case "resume":
					return {
						id: m.id,
						type: m.type,
						timestamp: m.createdAt,
						label: `Resumed: ${title}`,
					};
				case "claim":
					return {
						id: m.id,
						type: m.type,
						timestamp: m.createdAt,
						label: `Claimed 1 serving: ${title}`,
					};
			}
		};

		return [...mutations]
			.sort((a, b) => b.createdAt - a.createdAt)
			.slice(0, limit)
			.map(formatMutation);
	}

	async resetDemoListings(origin?: GeoPoint | null): Promise<FoodListing[]> {
		await storage.clearCachedListingsData();
		if (!origin) return [];
		const seeded = buildSeedListings(origin);
		await storage.setListings(seeded);
		return seeded;
	}

	async createBroadcast(input: CreateBroadcastInput): Promise<FoodListing> {
		const now = Date.now();
		const all = await this.loadNormalized(input.location);
		const created: FoodListing = {
			id: `broadcast-${now}`,
			title: input.title.trim() || "Fresh Food Available",
			description: input.description.trim() || "Home-cooked portions available nearby.",
			servings: Math.max(1, input.servings),
			remainingServings: Math.max(1, input.servings),
			serverName: input.serverName,
			location: input.location,
			status: "active",
			createdAt: now,
			expiresAt: now + (input.ttlMs ?? DEFAULT_TTL_MS),
			claimedBy: [],
		};
		const next = [created, ...all];
		await storage.setListings(next);
		await storage.enqueueMutation({
			id: `mut-${now}`,
			type: "create",
			payload: { listingId: created.id },
			createdAt: now,
		});
		return created;
	}

	extendBroadcast(id: string, extraMs = EXTEND_TTL_MS): Promise<FoodListing | null> {
		return this.updateListing(
			id,
			(item, now) =>
				isLive(item)
					? { ...item, expiresAt: Math.max(item.expiresAt, now) + extraMs }
					: null,
			{ type: "extend", payload: { listingId: id, extraMs } },
		);
	}

	renewBroadcast(id: string): Promise<FoodListing | null> {
		return this.updateListing(
			id,
			(item, now) =>
				isRenewable(item, now)
					? { ...item, status: "active", expiresAt: now + DEFAULT_TTL_MS }
					: null,
			{ type: "renew", payload: { listingId: id } },
		);
	}

	setBroadcastPaused(id: string, paused: boolean): Promise<FoodListing | null> {
		return this.updateListing(
			id,
			(item) => (isLive(item) ? { ...item, status: paused ? "paused" : "active" } : null),
			{ type: paused ? "pause" : "resume", payload: { listingId: id } },
		);
	}

	claimListing(id: string, claimerName: string): Promise<FoodListing | null> {
		return this.updateListing(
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
		);
	}
}

export const listingsRepository: ListingsRepository = new LocalListingsRepository();
