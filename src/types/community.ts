export const POST_KINDS = ["help", "discussion", "ngo_campaign", "sponsor"] as const;
export type PostKind = (typeof POST_KINDS)[number];

/** How someone responds to a help post or NGO campaign. */
export type RsvpStatus = "interested" | "willing";

export interface PostRsvp {
	username: string;
	status: RsvpStatus;
	updatedAt: number;
}

export interface PostComment {
	id: string;
	author: string;
	body: string;
	createdAt: number;
}

/**
 * One post in the Community space. Flat, SQL-friendly fields so the local
 * AsyncStorage mock can be swapped for a self-hosted SQL API without changing UI.
 */
export interface CommunityPost {
	id: string;
	kind: PostKind;
	title: string;
	body: string;
	author: string;
	/** Organization or company display name for NGO campaigns and sponsor ads. */
	orgName?: string;
	/** Optional area or venue (e.g. "Sylhet Sadar", "Dhanmondi 27"). */
	area?: string;
	/** Short timing label for events/help calls (e.g. "Fri 4:00 PM"). */
	whenLabel?: string;
	/** Participating NGOs collaborating on an NGO campaign. */
	partnerOrgs: string[];
	/** Optional funding goal and demo raised total in BDT for NGO campaigns. */
	fundingGoalBdt?: number;
	fundingRaisedBdt?: number;
	/** Sponsor ad call-to-action button label and optional destination link. */
	ctaLabel?: string;
	ctaUrl?: string;
	rsvps: PostRsvp[];
	comments: PostComment[];
	createdAt: number;
}

export type CommunityFilter = "all" | PostKind;
