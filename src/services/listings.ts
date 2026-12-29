import AsyncStorage from "@react-native-async-storage/async-storage";

import { ApiError, apiRequest } from "@/services/api";
import type { FoodListing, FoodTag, GeoPoint, UserStats } from "@/types/food";

/** Still running. Fully reserved meals count too: their plates have to be collected. */
export const isLive = (listing: FoodListing): boolean => listing.status !== "expired";

/** What a server can write about their meal, when posting or editing it. */
export interface BroadcastDetails {
	title: string;
	description: string;
	servings: number;
	tags: FoodTag[];
}

export interface CreateBroadcastInput extends BroadcastDetails {
	location: GeoPoint;
}

const claimsKey = (username: string) => `sohom_claims_${username.toLowerCase()}`;

/** Removes the pickups saved on this phone. Call on sign out. */
export const clearSavedClaims = (username: string) =>
	AsyncStorage.removeItem(claimsKey(username)).catch(() => undefined);

/** Meals on the Sohom server. It identifies the user by their token and refuses with null. */
export const listingsRepository = {
	listNearby: (origin: GeoPoint, radiusKm: number) => {
		const params = new URLSearchParams({
			lat: String(origin.latitude),
			lng: String(origin.longitude),
			radiusKm: String(radiusKm),
		});
		return apiRequest<FoodListing[]>(`/v1/listings/nearby?${params.toString()}`);
	},

	/** The user's live broadcast, or a recently expired one they can still renew. */
	getCurrentBroadcast: () => apiRequest<FoodListing | null>("/v1/listings/mine/current"),

	getStats: () => apiRequest<UserStats>("/v1/listings/mine/stats"),

	createBroadcast: (input: CreateBroadcastInput) =>
		apiRequest<FoodListing>("/v1/listings", {
			method: "POST",
			body: {
				title: input.title,
				description: input.description,
				servings: input.servings,
				tags: input.tags,
				location: input.location,
			},
		}),

	/** Edits a live broadcast. Servings never drop below what was already claimed. */
	updateBroadcast: (id: string, details: BroadcastDetails) =>
		apiRequest<FoodListing | null>(`/v1/listings/${encodeURIComponent(id)}`, {
			method: "PATCH",
			body: details,
		}),

	extendBroadcast: (id: string) =>
		apiRequest<FoodListing | null>(`/v1/listings/${encodeURIComponent(id)}/extend`, {
			method: "POST",
			body: {},
		}),

	/** Brings an expired broadcast back for a fresh pickup window. */
	renewBroadcast: (id: string) =>
		apiRequest<FoodListing | null>(`/v1/listings/${encodeURIComponent(id)}/renew`, {
			method: "POST",
		}),

	setBroadcastPaused: (id: string, paused: boolean) =>
		apiRequest<FoodListing | null>(`/v1/listings/${encodeURIComponent(id)}/pause`, {
			method: "POST",
			body: { paused },
		}),

	claimListing: (id: string) =>
		apiRequest<FoodListing | null>(`/v1/listings/${encodeURIComponent(id)}/claim`, {
			method: "POST",
		}),

	/** Gives one of the user's claimed servings back. */
	cancelClaim: (id: string) =>
		apiRequest<FoodListing | null>(
			`/v1/listings/${encodeURIComponent(id)}/cancel-claim`,
			{ method: "POST" },
		),

	/**
	 * Listings where the user still has a serving to pick up, soonest window first.
	 * Kept on the phone too, so the pickup PIN still opens with no signal.
	 */
	getMyClaims: async (username: string) => {
		try {
			const claims = await apiRequest<FoodListing[]>("/v1/listings/mine/claims");
			await AsyncStorage.setItem(claimsKey(username), JSON.stringify(claims)).catch(
				() => undefined,
			);
			return claims;
		} catch (error) {
			const isOffline = error instanceof ApiError && error.status === 0;
			const saved = isOffline ? await AsyncStorage.getItem(claimsKey(username)) : null;
			if (!saved) throw error;
			const claims: FoodListing[] = JSON.parse(saved);
			return claims.filter((item) => item.expiresAt > Date.now());
		}
	},

	/**
	 * The host confirms handoffs by PIN (typed, or several from a scanned QR).
	 * Returns null when no waiting claim matches, so a wrong PIN changes nothing.
	 */
	confirmPickup: (id: string, pins: string[]) =>
		apiRequest<FoodListing | null>(
			`/v1/listings/${encodeURIComponent(id)}/confirm-pickup`,
			{
				method: "POST",
				body: { pins },
			},
		),

	/** Ends a live broadcast early. The host can still renew it for a while. */
	expireBroadcastNow: (id: string) =>
		apiRequest<FoodListing | null>(`/v1/listings/${encodeURIComponent(id)}/expire-now`, {
			method: "POST",
		}),
};
