import { parsePartnerOrgs, supportsRsvp } from "@/lib/community";
import { apiRequest, isRemoteApiEnabled } from "@/services/api";
import { serial, storage } from "@/services/storage";
import type { CommunityPost, PostKind, RsvpStatus } from "@/types/community";

const HOUR_MS = 60 * 60 * 1000;

export interface CreateCommunityPostInput {
	kind: PostKind;
	title: string;
	body: string;
	author: string;
	orgName?: string;
	area?: string;
	whenLabel?: string;
	partnerOrgs?: string[];
	fundingGoalBdt?: number;
	ctaLabel?: string;
	ctaUrl?: string;
}

/**
 * Backend boundary for the Community space.
 * Replace `communityRepository` with HTTP/SQL calls to your own server later
 * without touching any screen or hook.
 */
export interface CommunityRepository {
	listPosts: () => Promise<CommunityPost[]>;
	createPost: (input: CreateCommunityPostInput) => Promise<CommunityPost>;
	/** Only the author can delete their post. */
	deletePost: (id: string, author: string) => Promise<boolean>;
	/** Sets "interested" or "willing"; choosing the same status again clears it. */
	toggleRsvp: (
		postId: string,
		username: string,
		status: RsvpStatus,
	) => Promise<CommunityPost | null>;
	addComment: (
		postId: string,
		author: string,
		body: string,
	) => Promise<CommunityPost | null>;
	deleteComment: (
		postId: string,
		commentId: string,
		author: string,
	) => Promise<CommunityPost | null>;
	/** Joins or leaves an NGO collaboration campaign by organization name. */
	togglePartnerOrg: (postId: string, orgName: string) => Promise<CommunityPost | null>;
	/** Local demo pledge counter. Swap for a hosted payment checkout + webhook later. */
	pledgeFunding: (postId: string, amountBdt: number) => Promise<CommunityPost | null>;
	resetDemoPosts: () => Promise<CommunityPost[]>;
}

/** Sample posts covering all four Idea Pad flows so the UI is testable on first open. */
const buildDemoPosts = (now: number): CommunityPost[] => [
	{
		id: "demo-help-packing",
		kind: "help",
		title: "Friday evening hot meal distribution",
		body: "We have 120 sealed khichuri boxes from two neighborhood kitchens. Looking for volunteers to help hand out boxes quietly near the station.",
		author: "chef_rahim",
		area: "Kamalapur & Motijheel",
		whenLabel: "Tomorrow, 5:30 PM",
		partnerOrgs: [],
		rsvps: [
			{ username: "tania_dhaka", status: "willing", updatedAt: now - 3 * HOUR_MS },
			{ username: "farhan_v", status: "willing", updatedAt: now - 2 * HOUR_MS },
			{ username: "nadia_m", status: "interested", updatedAt: now - HOUR_MS },
		],
		comments: [
			{
				id: "demo-c-1",
				author: "tania_dhaka",
				body: "I can bring two thermal bags and cover the north gate side.",
				createdAt: now - 2 * HOUR_MS,
			},
		],
		createdAt: now - 4 * HOUR_MS,
	},
	{
		id: "demo-ngo-flood",
		kind: "ngo_campaign",
		title: "Joint Flood Relief Kitchen: Feni & Cumilla",
		body: "Three local groups are pooling dry rations, clean water, and portable stoves for families displaced by rising water. Other NGOs can join as co-organizers or coordinate supply trucks here.",
		author: "sohom_relief",
		orgName: "Sohom Relief Network",
		area: "Feni Sadar & Chouddagram",
		whenLabel: "Ongoing · 7-day drive",
		partnerOrgs: ["Sohom Relief Network", "Shobuj Bangla Youth", "Dhanmondi Food Bank"],
		fundingGoalBdt: 150_000,
		fundingRaisedBdt: 68_500,
		rsvps: [
			{ username: "rafiq_ngo", status: "willing", updatedAt: now - 5 * HOUR_MS },
			{ username: "sadia_k", status: "interested", updatedAt: now - 4 * HOUR_MS },
		],
		comments: [
			{
				id: "demo-c-2",
				author: "rafiq_ngo",
				body: "Our pickup van leaves Dhaka at 6 AM Saturday with 400 kg rice and saline packs.",
				createdAt: now - 3 * HOUR_MS,
			},
		],
		createdAt: now - 8 * HOUR_MS,
	},
	{
		id: "demo-discussion-flood",
		kind: "discussion",
		title: "How should we coordinate dry food drop-offs during heavy rain?",
		body: "Last month's flood showed that cooked food spoils quickly when roads get blocked. Sharing ideas on building small ward-level dry ration kits (chira, gur, biscuits, ORS) before the next storm hits.",
		author: "mehedi_hasan",
		area: "Sylhet & Sunamganj",
		partnerOrgs: [],
		rsvps: [],
		comments: [
			{
				id: "demo-c-3",
				author: "anika_r",
				body: "Double-bagging chira and dates in zip pouches worked really well for our college team.",
				createdAt: now - 6 * HOUR_MS,
			},
			{
				id: "demo-c-4",
				author: "imran_bd",
				body: "Count me in for packing kits in Uttara if someone can store cartons overnight.",
				createdAt: now - 4 * HOUR_MS,
			},
		],
		createdAt: now - 12 * HOUR_MS,
	},
	{
		id: "demo-sponsor-kitchen",
		kind: "sponsor",
		title: "Zero-Waste Partner Spotlight: Puran Dhaka Spice House",
		body: "Every night after 10 PM we donate unsold sealed meals through Sohom instead of throwing them out. Mention Sohom at dine-in this week for 10% off family platters, with proceeds funding 50 community meals.",
		author: "sponsor_desk",
		orgName: "Puran Dhaka Spice House",
		area: "Dhanmondi 27 · Partner Offer",
		partnerOrgs: [],
		ctaLabel: "View partner offer",
		ctaUrl: "https://example.com/sohom-partner",
		rsvps: [],
		comments: [],
		createdAt: now - 18 * HOUR_MS,
	},
];

const loadPosts = async (): Promise<CommunityPost[]> => {
	const stored = await storage.getCommunityPosts();
	if (stored) return stored;
	const seeded = buildDemoPosts(Date.now());
	await storage.setCommunityPosts(seeded);
	return seeded;
};

/** Applies `change` to one post and persists it. Returning null refuses the change. */
const updatePost = (
	postId: string,
	change: (post: CommunityPost, now: number) => CommunityPost | null,
): Promise<CommunityPost | null> =>
	serial(async () => {
		const now = Date.now();
		const all = await loadPosts();
		const target = all.find((post) => post.id === postId);
		const updated = target ? change(target, now) : null;
		if (!updated) return null;
		await storage.setCommunityPosts(
			all.map((post) => (post.id === postId ? updated : post)),
		);
		return updated;
	});

/** Local AsyncStorage mock used when `EXPO_PUBLIC_API_URL` is unset. */
const localCommunityRepository: CommunityRepository = {
	listPosts: () =>
		serial(async () => {
			const all = await loadPosts();
			return [...all].sort((a, b) => b.createdAt - a.createdAt);
		}),

	createPost: (input) =>
		serial(async () => {
			const now = Date.now();
			const all = await loadPosts();
			const orgName = input.orgName?.trim() || undefined;
			const rawPartners = input.partnerOrgs ?? [];
			const partnerOrgs =
				input.kind === "ngo_campaign"
					? parsePartnerOrgs([orgName ?? "", ...rawPartners].join(","))
					: [];
			const goal =
				input.kind === "ngo_campaign" && input.fundingGoalBdt && input.fundingGoalBdt > 0
					? Math.round(input.fundingGoalBdt)
					: undefined;

			const created: CommunityPost = {
				id: `post-${now}`,
				kind: input.kind,
				title: input.title.trim(),
				body: input.body.trim(),
				author: input.author,
				orgName,
				area: input.area?.trim() || undefined,
				whenLabel: input.whenLabel?.trim() || undefined,
				partnerOrgs,
				fundingGoalBdt: goal,
				fundingRaisedBdt: goal ? 0 : undefined,
				ctaLabel: input.ctaLabel?.trim() || undefined,
				ctaUrl: input.ctaUrl?.trim() || undefined,
				rsvps: [],
				comments: [],
				createdAt: now,
			};
			await storage.setCommunityPosts([created, ...all]);
			return created;
		}),

	deletePost: (id, author) =>
		serial(async () => {
			const all = await loadPosts();
			const next = all.filter((post) => !(post.id === id && post.author === author));
			if (next.length === all.length) return false;
			await storage.setCommunityPosts(next);
			return true;
		}),

	toggleRsvp: (postId, username, status) =>
		updatePost(postId, (post, now) => {
			if (!supportsRsvp(post.kind)) return null;
			const existing = post.rsvps.find((r) => r.username === username);
			const nextRsvps =
				existing?.status === status
					? post.rsvps.filter((r) => r.username !== username)
					: [
							...post.rsvps.filter((r) => r.username !== username),
							{ username, status, updatedAt: now },
						];
			return { ...post, rsvps: nextRsvps };
		}),

	addComment: (postId, author, body) =>
		updatePost(postId, (post, now) => {
			const clean = body.trim();
			if (!clean) return null;
			return {
				...post,
				comments: [
					...post.comments,
					{ id: `comment-${now}`, author, body: clean, createdAt: now },
				],
			};
		}),

	deleteComment: (postId, commentId, author) =>
		updatePost(postId, (post) => {
			const next = post.comments.filter(
				(c) => !(c.id === commentId && c.author === author),
			);
			if (next.length === post.comments.length) return null;
			return { ...post, comments: next };
		}),

	togglePartnerOrg: (postId, orgName) =>
		updatePost(postId, (post) => {
			if (post.kind !== "ngo_campaign") return null;
			const clean = orgName.trim();
			if (!clean) return null;
			const exists = post.partnerOrgs.some(
				(org) => org.toLowerCase() === clean.toLowerCase(),
			);
			const nextOrgs = exists
				? post.partnerOrgs.filter((org) => org.toLowerCase() !== clean.toLowerCase())
				: [...post.partnerOrgs, clean];
			return { ...post, partnerOrgs: nextOrgs };
		}),

	pledgeFunding: (postId, amountBdt) =>
		updatePost(postId, (post) => {
			if (post.kind !== "ngo_campaign" || amountBdt <= 0) return null;
			const nextRaised = (post.fundingRaisedBdt ?? 0) + Math.round(amountBdt);
			return { ...post, fundingRaisedBdt: nextRaised };
		}),

	resetDemoPosts: () =>
		serial(async () => {
			const seeded = buildDemoPosts(Date.now());
			await storage.setCommunityPosts(seeded);
			return seeded;
		}),
};

const remoteCommunityRepository: CommunityRepository = {
	listPosts: () => apiRequest<CommunityPost[]>("/v1/community/posts"),

	createPost: (input) =>
		apiRequest<CommunityPost>("/v1/community/posts", {
			method: "POST",
			body: {
				kind: input.kind,
				title: input.title,
				body: input.body,
				orgName: input.orgName,
				area: input.area,
				whenLabel: input.whenLabel,
				partnerOrgs: input.partnerOrgs ?? [],
				fundingGoalBdt: input.fundingGoalBdt,
				ctaLabel: input.ctaLabel,
				ctaUrl: input.ctaUrl,
			},
		}),

	deletePost: async (id) => {
		const res = await apiRequest<{ ok: boolean }>(
			`/v1/community/posts/${encodeURIComponent(id)}`,
			{ method: "DELETE" },
		);
		return res.ok;
	},

	toggleRsvp: (postId, _username, status) =>
		apiRequest<CommunityPost | null>(
			`/v1/community/posts/${encodeURIComponent(postId)}/rsvp`,
			{ method: "POST", body: { status } },
		),

	addComment: (postId, _author, body) =>
		apiRequest<CommunityPost | null>(
			`/v1/community/posts/${encodeURIComponent(postId)}/comments`,
			{ method: "POST", body: { body } },
		),

	deleteComment: (postId, commentId) =>
		apiRequest<CommunityPost | null>(
			`/v1/community/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
			{ method: "DELETE" },
		),

	togglePartnerOrg: (postId, orgName) =>
		apiRequest<CommunityPost | null>(
			`/v1/community/posts/${encodeURIComponent(postId)}/partners`,
			{ method: "POST", body: { orgName } },
		),

	pledgeFunding: (postId, amountBdt) =>
		apiRequest<CommunityPost | null>(
			`/v1/community/posts/${encodeURIComponent(postId)}/pledge`,
			{ method: "POST", body: { amountBdt } },
		),

	resetDemoPosts: () => apiRequest<CommunityPost[]>("/v1/community/posts"),
};

export const communityRepository: CommunityRepository = isRemoteApiEnabled
	? remoteCommunityRepository
	: localCommunityRepository;
