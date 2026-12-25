import {
	keepPreviousData,
	useIsMutating,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { useCallback } from "react";

import { CreateBroadcastInput, isLive, listingsRepository } from "@/services/listings";
import { useLocationStore } from "@/stores/location-store";
import { useNoticeStore } from "@/stores/notice-store";
import { useRadiusStore } from "@/stores/radius-store";
import { selectUsername, useSessionStore } from "@/stores/session-store";
import { ActivityEntry, FoodListing, GeoPoint, UserStats } from "@/types/food";

export { RADIUS_OPTIONS_KM } from "@/stores/radius-store";

// Stable empty values, so effects that depend on these don't re-run every render.
const EMPTY_STATS: UserStats = {
	mealsShared: 0,
	servingsClaimed: 0,
	activeBroadcasts: 0,
};
const EMPTY_LISTINGS: FoodListing[] = [];
const EMPTY_ACTIVITY: ActivityEntry[] = [];

/**
 * Rounds to 3 decimals (~110 m) so the nearby query key only changes when the
 * user actually moves, not on every GPS tick.
 */
const roundOrigin = ({ latitude, longitude }: GeoPoint): GeoPoint => {
	return {
		latitude: Math.round(latitude * 1000) / 1000,
		longitude: Math.round(longitude * 1000) / 1000,
	};
};

// Refetch just after the expiry time, so the listing is already marked expired.
const EXPIRY_BUFFER_MS = 1000;

/**
 * Ms until the soonest live listing expires, or false when none will.
 * Used as `refetchInterval`, so stale pins drop on time without polling.
 */
const untilNextExpiry = (listings: FoodListing[]) => {
	const soonest = Math.min(...listings.filter(isLive).map((item) => item.expiresAt));
	if (!Number.isFinite(soonest)) return false;
	return Math.max(soonest - Date.now(), 0) + EXPIRY_BUFFER_MS;
};

/** Query keys. Everything sits under `listingKeys.all` so one invalidation refreshes it all. */
const listingKeys = {
	all: ["listings"] as const,
	nearby: (origin: GeoPoint | null, radiusKm: number) =>
		[...listingKeys.all, "nearby", origin, radiusKm] as const,
	currentBroadcast: (username: string | null) =>
		[...listingKeys.all, "currentBroadcast", username] as const,
	stats: (username: string | null) => [...listingKeys.all, "stats", username] as const,
	activity: () => [...listingKeys.all, "activity"] as const,
};

/**
 * Nearby listings, the user's broadcast, stats, activity and listing mutations.
 * Backed by one shared TanStack Query cache, so every screen sees the same data.
 */
export const useListings = () => {
	const queryClient = useQueryClient();
	const username = useSessionStore(selectUsername);
	const showNotice = useNoticeStore((s) => s.showNotice);
	const coords = useLocationStore((s) => s.coords);
	const radiusKm = useRadiusStore((s) => s.radiusKm);
	const setRadiusKm = useRadiusStore((s) => s.setRadiusKm);

	const origin = coords ? roundOrigin(coords) : null;

	const nearbyQuery = useQuery({
		queryKey: listingKeys.nearby(origin, radiusKm),
		queryFn: () => (origin ? listingsRepository.listNearby(origin, radiusKm) : []),
		enabled: origin !== null,
		placeholderData: keepPreviousData,
		refetchInterval: (query) => untilNextExpiry(query.state.data ?? EMPTY_LISTINGS),
	});

	const currentBroadcastQuery = useQuery({
		queryKey: listingKeys.currentBroadcast(username),
		queryFn: () =>
			username ? listingsRepository.getCurrentBroadcastForUser(username) : null,
		enabled: username !== null,
		refetchInterval: (query) =>
			query.state.data ? untilNextExpiry([query.state.data]) : false,
	});

	const statsQuery = useQuery({
		queryKey: listingKeys.stats(username),
		queryFn: () =>
			username ? listingsRepository.getStatsForUser(username) : EMPTY_STATS,
		enabled: username !== null,
	});

	const activityQuery = useQuery({
		queryKey: listingKeys.activity(),
		queryFn: () => listingsRepository.getRecentActivity(4),
	});

	const refresh = useCallback(
		() => queryClient.invalidateQueries({ queryKey: listingKeys.all }),
		[queryClient],
	);

	// Shared by every listing mutation: refetch all listing data once it settles.
	const mutationDefaults = {
		mutationKey: listingKeys.all,
		onSettled: refresh,
	};

	const createMutation = useMutation({
		...mutationDefaults,
		mutationFn: (input: CreateBroadcastInput) =>
			listingsRepository.createBroadcast(input),
		onSuccess: (created) => showNotice("success", `Broadcast live: ${created.title}`),
	});

	const extendMutation = useMutation({
		...mutationDefaults,
		mutationFn: (id: string) => listingsRepository.extendBroadcast(id),
		onSuccess: (updated) => {
			if (updated) showNotice("info", "Broadcast extended by 30 minutes.");
		},
	});

	const renewMutation = useMutation({
		...mutationDefaults,
		mutationFn: (id: string) => listingsRepository.renewBroadcast(id),
		onSuccess: (updated) => {
			if (updated) showNotice("success", "Broadcast renewed for 1 hour.");
			else showNotice("warning", "Too late to renew. Share a fresh meal instead.");
		},
	});

	const pauseMutation = useMutation({
		...mutationDefaults,
		mutationFn: ({ id, paused }: { id: string; paused: boolean }) =>
			listingsRepository.setBroadcastPaused(id, paused),
		onSuccess: (updated, { paused }) => {
			if (updated)
				showNotice("info", paused ? "Broadcast paused." : "Broadcast resumed.");
		},
	});

	const claimMutation = useMutation({
		...mutationDefaults,
		mutationFn: ({ id, claimerName }: { id: string; claimerName: string }) =>
			listingsRepository.claimListing(id, claimerName),
		onSuccess: (updated) => {
			if (updated) {
				showNotice("success", `Claimed 1 serving (${updated.remainingServings} left).`);
			} else {
				showNotice("warning", "Listing is no longer available.");
			}
		},
	});

	const resetMutation = useMutation({
		...mutationDefaults,
		mutationFn: () => listingsRepository.resetDemoListings(coords),
		onSuccess: () => showNotice("info", "Cached data cleared and demo listings reset."),
	});

	const isBusy = useIsMutating({ mutationKey: listingKeys.all }) > 0;

	return {
		listings: nearbyQuery.data ?? EMPTY_LISTINGS,
		currentBroadcast: currentBroadcastQuery.data ?? null,
		stats: statsQuery.data ?? EMPTY_STATS,
		recentActivity: activityQuery.data ?? EMPTY_ACTIVITY,
		radiusKm,
		isBusy,
		refresh,
		setRadiusKm,
		createBroadcast: createMutation.mutateAsync,
		extendBroadcast: extendMutation.mutateAsync,
		renewBroadcast: renewMutation.mutateAsync,
		togglePauseBroadcast: (id: string, paused: boolean) =>
			pauseMutation.mutateAsync({ id, paused }),
		claimListing: (id: string, claimerName: string) =>
			claimMutation.mutateAsync({ id, claimerName }),
		resetDemoListings: () => resetMutation.mutateAsync(),
	};
};
