import { expect, test } from "bun:test";

import { orderStops, tripUrl } from "./trip";

const at = (latitude: number, longitude: number) => ({
	location: { latitude, longitude },
});

test("orderStops visits the nearest pickup first, then the nearest from there", () => {
	const far = at(23.83, 90.4);
	const near = at(23.811, 90.4);
	const middle = at(23.82, 90.4);
	expect(orderStops({ latitude: 23.81, longitude: 90.4 }, [far, near, middle])).toEqual([
		near,
		middle,
		far,
	]);
});

test("tripUrl ends at the last stop and passes the rest as waypoints", () => {
	const url = new URL(
		tripUrl({ latitude: 1, longitude: 2 }, [at(3, 4), at(5, 6), at(7, 8)]),
	);
	expect(url.searchParams.get("origin")).toBe("1,2");
	expect(url.searchParams.get("waypoints")).toBe("3,4|5,6");
	expect(url.searchParams.get("destination")).toBe("7,8");
});
