import { expect, test } from "bun:test";

import { buildDemoListings, DEMO_SERVER_PINS } from "./demo-data";

const origin = { latitude: 23.81, longitude: 90.41 };

test("signed-in demo has your broadcast with known PINs and pickups to test", () => {
	const listings = buildDemoListings(origin, "mercury");
	const own = listings.filter((l) => l.serverName === "mercury");
	expect(own).toHaveLength(1);
	expect(own[0].claims.map((c) => c.pin)).toEqual([...DEMO_SERVER_PINS]);

	const yourPickups = listings.filter((l) =>
		l.claims.some((c) => c.claimer === "mercury"),
	);
	expect(yourPickups.length).toBeGreaterThanOrEqual(2);
});

test("signed-out demo only has meals from others", () => {
	const listings = buildDemoListings(origin, null);
	expect(listings.every((l) => l.claims.length === 0)).toBe(true);
	expect(listings.some((l) => l.status === "paused")).toBe(true);
});
