import { describe, expect, it } from "bun:test";

import {
	countRsvps,
	filterPosts,
	fundingProgressPct,
	parsePartnerOrgs,
	safeExternalUrl,
	supportsRsvp,
	userRsvpStatus,
} from "@/lib/community";
import type { CommunityPost } from "@/types/community";

const samplePost = (overrides: Partial<CommunityPost> = {}): CommunityPost => ({
	id: "post-1",
	kind: "help",
	title: "Weekend meal packing",
	body: "Need 6 volunteers to pack dinner boxes.",
	author: "amina",
	partnerOrgs: [],
	rsvps: [],
	comments: [],
	createdAt: 1_700_000_000_000,
	...overrides,
});

describe("community helpers", () => {
	it("enables RSVP only on help and NGO campaign posts", () => {
		expect(supportsRsvp("help")).toBe(true);
		expect(supportsRsvp("ngo_campaign")).toBe(true);
		expect(supportsRsvp("discussion")).toBe(false);
		expect(supportsRsvp("sponsor")).toBe(false);
	});

	it("counts interested and willing RSVPs and looks up the active user", () => {
		const post = samplePost({
			rsvps: [
				{ username: "raian", status: "willing", updatedAt: 1 },
				{ username: "tania", status: "interested", updatedAt: 2 },
				{ username: "karim", status: "willing", updatedAt: 3 },
			],
		});

		expect(countRsvps(post)).toEqual({ interested: 1, willing: 2, total: 3 });
		expect(userRsvpStatus(post, "raian")).toBe("willing");
		expect(userRsvpStatus(post, "tania")).toBe("interested");
		expect(userRsvpStatus(post, "stranger")).toBeNull();
		expect(userRsvpStatus(post, null)).toBeNull();
	});

	it("clamps funding progress between 0 and 100", () => {
		expect(fundingProgressPct(0, 50_000)).toBe(0);
		expect(fundingProgressPct(12_500, 50_000)).toBe(25);
		expect(fundingProgressPct(75_000, 50_000)).toBe(100);
		expect(fundingProgressPct(500, 0)).toBe(0);
	});

	it("filters posts by kind", () => {
		const posts = [
			samplePost({ id: "1", kind: "help" }),
			samplePost({ id: "2", kind: "sponsor" }),
			samplePost({ id: "3", kind: "discussion" }),
		];

		expect(filterPosts(posts, "all").map((p) => p.id)).toEqual(["1", "2", "3"]);
		expect(filterPosts(posts, "sponsor").map((p) => p.id)).toEqual(["2"]);
	});

	it("deduplicates and trims partner organization lists", () => {
		expect(parsePartnerOrgs("  Bidyanondo, Red Crescent, bidyanondo, , JAAGO ")).toEqual([
			"Bidyanondo",
			"Red Crescent",
			"JAAGO",
		]);
	});

	it("accepts only http/https CTA links", () => {
		expect(safeExternalUrl("https://sohom.org/offer")).toBe("https://sohom.org/offer");
		expect(safeExternalUrl("http://example.com")).toBe("http://example.com");
		expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
		expect(safeExternalUrl("   ")).toBeNull();
	});
});
