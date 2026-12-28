import type { FoodListing, FoodTag, GeoPoint } from "@/types/food";

/** Radius of the fuzzy area shown instead of a server's exact spot. */
export const APPROX_RADIUS_M = 200;
/** Listings ending within this window count as "expiring soon". */
const EXPIRING_SOON_MS = 30 * 60 * 1000;
const METERS_PER_DEGREE = 111_320;

/** Small stable hash, so a listing's fuzzy area is the same on every render. */
const hashToUnit = (text: string, salt: number) => {
	let h = 2166136261 ^ salt;
	for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
	return (h >>> 0) / 4294967295;
};

/**
 * The center of the fuzzy area for a listing: shifted up to ~70% of the radius in a
 * stable direction, so the real spot is always inside the circle but never its center.
 * With a real backend, the server should do this and never send exact spots to strangers.
 */
const approximateLocation = (listing: FoodListing): GeoPoint => {
	const angle = hashToUnit(listing.id, 1) * 2 * Math.PI;
	const meters = (0.3 + 0.4 * hashToUnit(listing.id, 2)) * APPROX_RADIUS_M;
	const { latitude, longitude } = listing.location;
	const cosLat = Math.cos((latitude * Math.PI) / 180) || 1;
	return {
		latitude: latitude + (meters * Math.sin(angle)) / METERS_PER_DEGREE,
		longitude: longitude + (meters * Math.cos(angle)) / (METERS_PER_DEGREE * cosLat),
	};
};

/** Only the server and people who claimed from it see the exact pickup spot. */
export const canSeeExactSpot = (listing: FoodListing, username: string | null) =>
	username !== null &&
	(listing.serverName === username || listing.claims.some((c) => c.claimer === username));

/** Where to draw a listing for this user: the exact spot, or the center of its fuzzy area. */
export const displayLocation = (listing: FoodListing, username: string | null) => {
	if (listing.locationApproximate) return listing.location;
	return canSeeExactSpot(listing, username)
		? listing.location
		: approximateLocation(listing);
};

/** Opens turn-by-turn directions in Google Maps (app if installed, else browser). */
export const directionsUrl = ({ latitude, longitude }: GeoPoint) =>
	`https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;

/** Whole minutes until the pickup window ends, never negative. */
export const minutesLeft = (listing: FoodListing, now: number) =>
	Math.max(0, Math.ceil((listing.expiresAt - now) / 60_000));

export const isExpiringSoon = (listing: FoodListing, now: number) =>
	listing.expiresAt - now <= EXPIRING_SOON_MS;

/** PINs of this user's servings on a listing that haven't been handed over yet. */
export const waitingPins = (listing: FoodListing, username: string | null) =>
	listing.claims
		.filter((c) => c.claimer === username && c.pickedUpAt === null)
		.map((c) => c.pin);

/** Explore filters. All selected filters must match. */
export type ListingFilter = "soon" | FoodTag;

export const matchesFilters = (
	listing: FoodListing,
	filters: readonly ListingFilter[],
	now: number,
) =>
	filters.every((filter) =>
		filter === "soon" ? isExpiringSoon(listing, now) : listing.tags?.includes(filter),
	);
