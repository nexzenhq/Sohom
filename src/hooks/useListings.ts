import { useCallback, useEffect, useState } from 'react';

import { CreateBroadcastInput, listingsRepository } from '@/services/listings';
import { storage } from '@/services/storage';
import { ActivityEntry, FoodListing, GeoPoint, NoticeLevel, UserStats } from '@/types/food';

export const RADIUS_OPTIONS_KM = [1, 3, 5, 10] as const;

interface UseListingsOptions {
  origin: GeoPoint | null;
  username: string | null;
  onNotice?: (level: NoticeLevel, message: string) => void;
}

const EMPTY_STATS: UserStats = {
  mealsShared: 0,
  servingsClaimed: 0,
  activeBroadcasts: 0,
};

/**
 * Decouples nearby food listings, radius filtering, stats, activity, and mutations from UI.
 */
export function useListings({ origin, username, onNotice }: UseListingsOptions) {
  const [listings, setListings] = useState<FoodListing[]>([]);
  const [activeBroadcast, setActiveBroadcast] = useState<FoodListing | null>(null);
  const [stats, setStats] = useState<UserStats>(EMPTY_STATS);
  const [recentActivity, setRecentActivity] = useState<ActivityEntry[]>([]);
  const [radiusKm, setRadiusKmState] = useState<number>(5);
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    storage.getRadiusKm().then(setRadiusKmState);
  }, []);

  const refresh = useCallback(
    async (targetOrigin?: GeoPoint | null, targetRadius?: number) => {
      const loc = targetOrigin ?? origin;
      const rad = targetRadius ?? radiusKm;
      if (loc) {
        const nearby = await listingsRepository.listNearby(loc, rad);
        setListings(nearby);
      }
      const activity = await listingsRepository.getRecentActivity(4);
      setRecentActivity(activity);

      if (username) {
        const [mine, userStats] = await Promise.all([
          listingsRepository.getActiveBroadcastForUser(username),
          listingsRepository.getStatsForUser(username),
        ]);
        setActiveBroadcast(mine);
        setStats(userStats);
      } else {
        setActiveBroadcast(null);
        setStats(EMPTY_STATS);
      }
    },
    [origin, radiusKm, username]
  );

  useEffect(() => {
    refresh();
  }, [refresh]);

  const setRadiusKm = useCallback(
    async (nextRadius: number) => {
      setRadiusKmState(nextRadius);
      await storage.setRadiusKm(nextRadius);
      await refresh(origin, nextRadius);
    },
    [origin, refresh]
  );

  const createBroadcast = useCallback(
    async (input: CreateBroadcastInput) => {
      setIsBusy(true);
      try {
        const created = await listingsRepository.createBroadcast(input);
        await refresh();
        onNotice?.('success', `Broadcast live: ${created.title}`);
        return created;
      } finally {
        setIsBusy(false);
      }
    },
    [refresh, onNotice]
  );

  const extendBroadcast = useCallback(
    async (id: string) => {
      setIsBusy(true);
      try {
        const updated = await listingsRepository.extendBroadcast(id);
        await refresh();
        if (updated) onNotice?.('info', 'Broadcast extended by 30 minutes.');
        return updated;
      } finally {
        setIsBusy(false);
      }
    },
    [refresh, onNotice]
  );

  const togglePauseBroadcast = useCallback(
    async (id: string, paused: boolean) => {
      setIsBusy(true);
      try {
        const updated = await listingsRepository.setBroadcastPaused(id, paused);
        await refresh();
        if (updated) {
          onNotice?.('info', paused ? 'Broadcast paused.' : 'Broadcast resumed.');
        }
        return updated;
      } finally {
        setIsBusy(false);
      }
    },
    [refresh, onNotice]
  );

  const claimListing = useCallback(
    async (id: string, claimerName: string) => {
      setIsBusy(true);
      try {
        const updated = await listingsRepository.claimListing(id, claimerName);
        await refresh();
        if (updated) {
          onNotice?.(
            'success',
            `Claimed 1 serving (${updated.remainingServings} left).`
          );
        } else {
          onNotice?.('warning', 'Listing is no longer available.');
        }
        return updated;
      } finally {
        setIsBusy(false);
      }
    },
    [refresh, onNotice]
  );

  const resetDemoListings = useCallback(async () => {
    setIsBusy(true);
    try {
      await listingsRepository.resetDemoListings(origin);
      await refresh();
      onNotice?.('info', 'Cached data cleared and demo listings reset.');
    } finally {
      setIsBusy(false);
    }
  }, [origin, refresh, onNotice]);

  return {
    listings,
    activeBroadcast,
    stats,
    recentActivity,
    radiusKm,
    isBusy,
    refresh,
    setRadiusKm,
    createBroadcast,
    extendBroadcast,
    togglePauseBroadcast,
    claimListing,
    resetDemoListings,
  };
}
