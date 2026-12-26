import {
	keepPreviousData,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";
import { useCallback } from "react";

import { useStrings } from "@/i18n";
import {
	type BroadcastDetails,
	type CreateBroadcastInput,
	isLive,
	listingsRepository,
} from "@/services/listings";
import { useLocationStore } from "@/stores/location-store";
import { useNoticeStore } from "@/stores/notice-store";
import { useRadiusStore } from "@/stores/radius-store";
import { selectUsername, useSessionStore } from "@/stores/session-store";
import type { ActivityEntry, FoodListing, GeoPoint, UserStats } from "@/types/food";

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
	claims: (username: string | null) => [...listingKeys.all, "claims", username] as const,
	activity: () => [...listingKeys.all, "activity"] as const,
};

/**
 * Nearby listings, the user's broadcast, stats, activity and listing actions.
 * Backed by one shared TanStack Query cache, so every screen sees the same data.
 *
 * Actions are fire-and-forget (`mutate`): each reports its own result as a notice.
 * `pending.<action>` is true only while that action runs, so one slow or failed
 * action never locks the other buttons.
 */
export const useListings = () => {
	const queryClient = useQueryClient();
	const t = useStrings();
	const username = useSessionStore(selectUsername);
	const showNotice = useNoticeStore((s) => s.showNotice);
	const coords = useLocationStore((s) => s.coords);
	const radiusKm = useRadiusStore((s) => s.radiusKm);
	const setRadiusKm = useRadiusStore((s) => s.setRadiusKm);

	const origin = coords ? roundOrigin(coords) : null;

	const nearbyQuery = useQuery({
		queryKey: listingKeys.nearby(origin, radiusKm),
		queryFn: () =>
			origin ? listingsRepository.listNearby(origin, radiusKm, username) : [],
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

	const claimsQuery = useQuery({
		queryKey: listingKeys.claims(username),
		queryFn: () => (username ? listingsRepository.getClaimsForUser(username) : []),
		enabled: username !== null,
		refetchInterval: (query) => untilNextExpiry(query.state.data ?? EMPTY_LISTINGS),
	});

	const activityQuery = useQuery({
		queryKey: listingKeys.activity(),
		queryFn: () => listingsRepository.getRecentActivity(4),
	});

	const refresh = useCallback(
		() => queryClient.invalidateQueries({ queryKey: listingKeys.all }),
		[queryClient],
	);

	// Shared by every action. The refetch is not awaited, so the button frees up as
	// soon as the change is saved; a failure always shows instead of doing nothing.
	const actionDefaults = {
		onSettled: () => {
			void refresh();
		},
		onError: (error: Error) => {
			if (__DEV__) console.warn("[listings] action failed", error);
			showNotice("error", t.notice.actionFailed);
		},
	};

	const createMutation = useMutation({
		...actionDefaults,
		mutationFn: (input: CreateBroadcastInput) =>
			listingsRepository.createBroadcast(input),
		onSuccess: (created) => showNotice("success", t.notice.broadcastLive(created.title)),
	});

	const editMutation = useMutation({
		...actionDefaults,
		mutationFn: ({ id, details }: { id: string; details: BroadcastDetails }) =>
			listingsRepository.updateBroadcast(id, details),
		onSuccess: (updated) => {
			if (updated) showNotice("success", t.notice.edited);
			else showNotice("warning", t.notice.unavailable);
		},
	});

	const extendMutation = useMutation({
		...actionDefaults,
		mutationFn: (id: string) => listingsRepository.extendBroadcast(id),
		onSuccess: (updated) => {
			if (updated) showNotice("info", t.notice.extended);
			else showNotice("warning", t.notice.unavailable);
		},
	});

	const renewMutation = useMutation({
		...actionDefaults,
		mutationFn: (id: string) => listingsRepository.renewBroadcast(id),
		onSuccess: (updated) => {
			if (updated) showNotice("success", t.notice.renewed);
			else showNotice("warning", t.notice.tooLateToRenew);
		},
	});

	const pauseMutation = useMutation({
		...actionDefaults,
		mutationFn: ({ id, paused }: { id: string; paused: boolean }) =>
			listingsRepository.setBroadcastPaused(id, paused),
		onSuccess: (updated, { paused }) => {
			if (!updated) showNotice("warning", t.notice.unavailable);
			else showNotice("info", paused ? t.notice.paused : t.notice.resumed);
		},
	});

	const claimMutation = useMutation({
		...actionDefaults,
		mutationFn: ({ id, claimerName }: { id: string; claimerName: string }) =>
			listingsRepository.claimListing(id, claimerName),
		onSuccess: (updated) => {
			if (updated) showNotice("success", t.notice.claimed(updated.remainingServings));
			else showNotice("warning", t.notice.unavailable);
		},
	});

	const unclaimMutation = useMutation({
		...actionDefaults,
		mutationFn: ({ id, claimerName }: { id: string; claimerName: string }) =>
			listingsRepository.cancelClaim(id, claimerName),
		onSuccess: (updated) => {
			if (updated) showNotice("info", t.notice.claimCancelled);
			else showNotice("warning", t.notice.unavailable);
		},
	});

	const pickupMutation = useMutation({
		...actionDefaults,
		mutationFn: ({
			id,
			serverName,
			pins,
		}: {
			id: string;
			serverName: string;
			pins: string[];
		}) => listingsRepository.confirmPickup(id, serverName, pins),
		onSuccess: (updated, { pins }) => {
			if (!updated) {
				showNotice("warning", t.notice.pinNoMatch);
				return;
			}
			const confirmed = updated.claims.filter(
				(c) => c.pickedUpAt !== null && pins.includes(c.pin),
			).length;
			showNotice("success", t.notice.pickupConfirmed(confirmed));
		},
	});

	const resetMutation = useMutation({
		...actionDefaults,
		mutationFn: () => listingsRepository.resetDemoListings(coords, username),
		onSuccess: () => showNotice("info", t.notice.demoReset),
	});

	const expireMutation = useMutation({
		...actionDefaults,
		mutationFn: (id: string) => listingsRepository.expireBroadcastNow(id),
		onSuccess: (updated) => {
			if (updated) showNotice("info", t.notice.expiredNow);
		},
	});

	return {
		listings: nearbyQuery.data ?? EMPTY_LISTINGS,
		currentBroadcast: currentBroadcastQuery.data ?? null,
		/** Live listings this user claimed from, soonest pickup first. */
		myClaims: claimsQuery.data ?? EMPTY_LISTINGS,
		stats: statsQuery.data ?? EMPTY_STATS,
		recentActivity: activityQuery.data ?? EMPTY_ACTIVITY,
		radiusKm,
		refresh,
		setRadiusKm,
		pending: {
			create: createMutation.isPending,
			edit: editMutation.isPending,
			extend: extendMutation.isPending,
			renew: renewMutation.isPending,
			pause: pauseMutation.isPending,
			claim: claimMutation.isPending,
			unclaim: unclaimMutation.isPending,
			pickup: pickupMutation.isPending,
			reset: resetMutation.isPending,
			expire: expireMutation.isPending,
		},
		createBroadcast: createMutation.mutate,
		updateBroadcast: (id: string, details: BroadcastDetails, onDone?: () => void) =>
			editMutation.mutate({ id, details }, { onSuccess: onDone }),
		extendBroadcast: (id: string) => extendMutation.mutate(id),
		renewBroadcast: (id: string) => renewMutation.mutate(id),
		togglePauseBroadcast: (id: string, paused: boolean) =>
			pauseMutation.mutate({ id, paused }),
		claimListing: (id: string, claimerName: string) =>
			claimMutation.mutate({ id, claimerName }),
		cancelClaim: (id: string, claimerName: string) =>
			unclaimMutation.mutate({ id, claimerName }),
		/** Server only: confirms handoffs by PIN. `onConfirmed` runs only when a PIN matched. */
		confirmPickup: (id: string, pins: string[], onConfirmed?: () => void) => {
			if (!username) return;
			pickupMutation.mutate(
				{ id, serverName: username, pins },
				{ onSuccess: (updated) => (updated ? onConfirmed?.() : undefined) },
			);
		},
		resetDemoListings: () => resetMutation.mutate(),
		expireBroadcastNow: (id: string) => expireMutation.mutate(id),
	};
};

export type ListingsPending = ReturnType<typeof useListings>["pending"];
