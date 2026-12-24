import { storage } from '@/services/storage';
import { ActivityEntry, FoodListing, GeoPoint, QueuedMutation, UserStats } from '@/types/food';

const EARTH_RADIUS_KM = 6371;
const DEFAULT_TTL_MS = 60 * 60 * 1000;
const EXTEND_TTL_MS = 30 * 60 * 1000;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in kilometers between two coordinates.
 */
export function haversineDistanceKm(a: GeoPoint, b: GeoPoint): number {
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const lat1 = toRad(a.latitude);
  const lat2 = toRad(b.latitude);

  const h =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  return 2 * EARTH_RADIUS_KM * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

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
  getActiveBroadcastForUser: (username: string) => Promise<FoodListing | null>;
  getStatsForUser: (username: string) => Promise<UserStats>;
  getRecentActivity: (limit?: number) => Promise<ActivityEntry[]>;
  resetDemoListings: (origin?: GeoPoint | null) => Promise<FoodListing[]>;
  createBroadcast: (input: CreateBroadcastInput) => Promise<FoodListing>;
  extendBroadcast: (id: string, extraMs?: number) => Promise<FoodListing | null>;
  setBroadcastPaused: (id: string, paused: boolean) => Promise<FoodListing | null>;
  claimListing: (id: string, claimerName: string) => Promise<FoodListing | null>;
}

function buildSeedListings(origin: GeoPoint): FoodListing[] {
  const now = Date.now();
  return [
    {
      id: 'seed-community-kitchen',
      title: 'Community Kitchen Meals',
      description: 'Warm rice & curry boxes ready for pickup.',
      servings: 12,
      remainingServings: 8,
      serverName: 'chef_rahim',
      location: {
        latitude: origin.latitude + 0.0022,
        longitude: origin.longitude + 0.0018,
      },
      status: 'active',
      createdAt: now - 10 * 60 * 1000,
      expiresAt: now + 90 * 60 * 1000,
      claimedBy: [],
    },
    {
      id: 'seed-local-share',
      title: 'Local Food Share',
      description: 'Fresh sandwiches and fruit packs.',
      servings: 6,
      remainingServings: 4,
      serverName: 'maya_kitchen',
      location: {
        latitude: origin.latitude - 0.0019,
        longitude: origin.longitude + 0.0025,
      },
      status: 'active',
      createdAt: now - 15 * 60 * 1000,
      expiresAt: now + 60 * 60 * 1000,
      claimedBy: [],
    },
  ];
}

function normalizeExpiry(listings: FoodListing[], now: number): FoodListing[] {
  return listings.map((item) => {
    if (item.status === 'active' && item.expiresAt <= now) {
      return { ...item, status: 'expired' };
    }
    return item;
  });
}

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

  async listNearby(origin: GeoPoint, radiusKm: number): Promise<FoodListing[]> {
    const all = await this.loadNormalized(origin);
    return all
      .filter((item) => item.status === 'active' || item.status === 'paused')
      .map((item) => ({
        ...item,
        distanceKm: haversineDistanceKm(origin, item.location),
      }))
      .filter((item) => (item.distanceKm ?? 0) <= radiusKm)
      .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));
  }

  async getActiveBroadcastForUser(username: string): Promise<FoodListing | null> {
    const all = await this.loadNormalized();
    const match = all.find(
      (item) =>
        item.serverName === username && (item.status === 'active' || item.status === 'paused')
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
        if (item.status === 'active' || item.status === 'paused') {
          activeBroadcasts += 1;
        }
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
      const listingId = String(m.payload.listingId ?? '');
      const title = titleById.get(listingId) ?? 'Food drop';
      switch (m.type) {
        case 'create':
          return { id: m.id, type: m.type, timestamp: m.createdAt, label: `Broadcasted: ${title}` };
        case 'extend':
          return { id: m.id, type: m.type, timestamp: m.createdAt, label: `Extended +30m: ${title}` };
        case 'pause':
          return { id: m.id, type: m.type, timestamp: m.createdAt, label: `Paused: ${title}` };
        case 'resume':
          return { id: m.id, type: m.type, timestamp: m.createdAt, label: `Resumed: ${title}` };
        case 'claim':
          return { id: m.id, type: m.type, timestamp: m.createdAt, label: `Claimed 1 serving: ${title}` };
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
      title: input.title.trim() || 'Fresh Food Available',
      description: input.description.trim() || 'Home-cooked portions available nearby.',
      servings: Math.max(1, input.servings),
      remainingServings: Math.max(1, input.servings),
      serverName: input.serverName,
      location: input.location,
      status: 'active',
      createdAt: now,
      expiresAt: now + (input.ttlMs ?? DEFAULT_TTL_MS),
      claimedBy: [],
    };
    const next = [created, ...all];
    await storage.setListings(next);
    await storage.enqueueMutation({
      id: `mut-${now}`,
      type: 'create',
      payload: { listingId: created.id },
      createdAt: now,
    });
    return created;
  }

  async extendBroadcast(id: string, extraMs = EXTEND_TTL_MS): Promise<FoodListing | null> {
    const now = Date.now();
    const all = await this.loadNormalized();
    let updated: FoodListing | null = null;
    const next = all.map((item) => {
      if (item.id !== id) return item;
      const base = Math.max(item.expiresAt, now);
      updated = { ...item, expiresAt: base + extraMs, status: 'active' };
      return updated;
    });
    await storage.setListings(next);
    if (updated) {
      await storage.enqueueMutation({
        id: `mut-${now}`,
        type: 'extend',
        payload: { listingId: id, extraMs },
        createdAt: now,
      });
    }
    return updated;
  }

  async setBroadcastPaused(id: string, paused: boolean): Promise<FoodListing | null> {
    const now = Date.now();
    const all = await this.loadNormalized();
    let updated: FoodListing | null = null;
    const next = all.map((item) => {
      if (item.id !== id) return item;
      if (item.status === 'claimed' || item.status === 'expired') return item;
      updated = { ...item, status: paused ? 'paused' : 'active' };
      return updated;
    });
    await storage.setListings(next);
    if (updated) {
      await storage.enqueueMutation({
        id: `mut-${now}`,
        type: paused ? 'pause' : 'resume',
        payload: { listingId: id },
        createdAt: now,
      });
    }
    return updated;
  }

  async claimListing(id: string, claimerName: string): Promise<FoodListing | null> {
    const now = Date.now();
    const all = await this.loadNormalized();
    let updated: FoodListing | null = null;
    const next = all.map((item) => {
      if (item.id !== id || item.status !== 'active' || item.remainingServings <= 0) {
        return item;
      }
      const remaining = item.remainingServings - 1;
      updated = {
        ...item,
        remainingServings: remaining,
        status: remaining === 0 ? 'claimed' : 'active',
        claimedBy: [...item.claimedBy, claimerName],
      };
      return updated;
    });
    await storage.setListings(next);
    if (updated) {
      await storage.enqueueMutation({
        id: `mut-${now}`,
        type: 'claim',
        payload: { listingId: id, claimerName },
        createdAt: now,
      });
    }
    return updated;
  }
}

export const listingsRepository: ListingsRepository = new LocalListingsRepository();
