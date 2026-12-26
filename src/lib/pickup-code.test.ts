import { describe, expect, test } from "bun:test";

import { decodePickupQr, encodePickupQr, newPin } from "./pickup-code";

describe("pickup QR", () => {
	test("round-trips a listing id and its PINs", () => {
		const data = encodePickupQr("broadcast-123", ["0042", "9917"]);
		expect(decodePickupQr(data)).toEqual({
			listingId: "broadcast-123",
			pins: ["0042", "9917"],
		});
	});

	test("ignores codes that aren't Sohom pickups", () => {
		expect(decodePickupQr("https://example.com")).toBeNull();
		expect(decodePickupQr("sohom:pickup:broadcast-1:abc")).toBeNull();
	});
});

test("newPin never repeats a PIN already on the listing", () => {
	const taken = Array.from({ length: 9_999 }, (_, i) => String(i).padStart(4, "0"));
	expect(newPin(taken)).toBe("9999");
});
