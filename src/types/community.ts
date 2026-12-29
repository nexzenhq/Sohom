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

/** One post in the Community space, as the server returns it. */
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
	/** Sponsor ad call-to-action button label and optional destination link. */
	ctaLabel?: string;
	ctaUrl?: string;
	rsvps: PostRsvp[];
	comments: PostComment[];
	createdAt: number;
}

export type CommunityFilter = "all" | PostKind;
