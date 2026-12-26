import { distanceKm } from "@/lib/geo";
import type { GeoPoint } from "@/types/food";

/** Google Maps takes up to 3 waypoints on mobile, so a trip covers 4 stops at most. */
export const MAX_TRIP_STOPS = 4;

/**
 * Orders stops by always going to the nearest unvisited one next. Not the perfect
 * route, but close for a handful of nearby pickups and easy to reason about.
 */
export const orderStops = <T extends { location: GeoPoint }>(
	origin: GeoPoint,
	stops: T[],
) => {
	const left = [...stops];
	const ordered: T[] = [];
	let here = origin;
	while (left.length > 0) {
		let nearest = 0;
		for (let i = 1; i < left.length; i++) {
			if (distanceKm(here, left[i].location) < distanceKm(here, left[nearest].location)) {
				nearest = i;
			}
		}
		const [next] = left.splice(nearest, 1);
		ordered.push(next);
		here = next.location;
	}
	return ordered;
};

const point = ({ latitude, longitude }: GeoPoint) => `${latitude},${longitude}`;

/** One multi-stop Google Maps route through the given stops, in order. */
export const tripUrl = (origin: GeoPoint, stops: readonly { location: GeoPoint }[]) => {
	const route = stops.slice(0, MAX_TRIP_STOPS).map((stop) => point(stop.location));
	const destination = route.pop() ?? point(origin);
	const params = new URLSearchParams({
		api: "1",
		origin: point(origin),
		destination,
		travelmode: "walking",
	});
	if (route.length > 0) params.set("waypoints", route.join("|"));
	return `https://www.google.com/maps/dir/?${params.toString()}`;
};
