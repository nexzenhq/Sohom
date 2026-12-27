import type {
	CommunityFilter,
	CommunityPost,
	PostKind,
	RsvpStatus,
} from "@/types/community";

/** Post kinds that support "Interested" / "Willing to go" engagement. */
export const supportsRsvp = (kind: PostKind): boolean =>
	kind === "help" || kind === "ngo_campaign";

/** Counts interested and willing-to-go responses separately. */
export const countRsvps = (post: CommunityPost) => {
	let interested = 0;
	let willing = 0;
	for (const rsvp of post.rsvps) {
		if (rsvp.status === "willing") willing += 1;
		else interested += 1;
	}
	return { interested, willing, total: interested + willing };
};

/** Returns the current user's RSVP choice for a post, or null if none. */
export const userRsvpStatus = (
	post: CommunityPost,
	username: string | null,
): RsvpStatus | null => {
	if (!username) return null;
	return post.rsvps.find((r) => r.username === username)?.status ?? null;
};

/** Clamped 0-100 progress percentage for NGO campaign funding bars. */
export const fundingProgressPct = (raised = 0, goal = 0): number => {
	if (goal <= 0 || raised <= 0) return 0;
	return Math.min(100, Math.round((raised / goal) * 100));
};

/** Filters posts by selected category tab, preserving newest-first order. */
export const filterPosts = (
	posts: readonly CommunityPost[],
	filter: CommunityFilter,
): CommunityPost[] =>
	filter === "all" ? [...posts] : posts.filter((post) => post.kind === filter);

/** Parses a comma-separated partner list into unique, trimmed names. */
export const parsePartnerOrgs = (raw: string): string[] => {
	const seen = new Set<string>();
	const result: string[] = [];
	for (const entry of raw.split(",")) {
		const clean = entry.trim();
		if (!clean) continue;
		const key = clean.toLowerCase();
		if (seen.has(key)) continue;
		seen.add(key);
		result.push(clean);
	}
	return result;
};

/** Accepts only http(s) URLs so sponsor CTA links stay safe to open. */
export const safeExternalUrl = (raw?: string): string | null => {
	const trimmed = raw?.trim();
	if (!trimmed) return null;
	if (!/^https?:\/\//i.test(trimmed)) return null;
	return trimmed;
};
