import { apiRequest } from "@/services/api";
import type { CommunityPost, PostKind, RsvpStatus } from "@/types/community";

export interface CreateCommunityPostInput {
	kind: PostKind;
	title: string;
	body: string;
	orgName?: string;
	area?: string;
	whenLabel?: string;
	partnerOrgs?: string[];
	ctaLabel?: string;
	ctaUrl?: string;
}

/** Community posts on the Sohom server, which identifies the author by their token. */
export const communityRepository = {
	listPosts: () => apiRequest<CommunityPost[]>("/v1/community/posts"),

	createPost: (input: CreateCommunityPostInput) =>
		apiRequest<CommunityPost>("/v1/community/posts", {
			method: "POST",
			body: { ...input, partnerOrgs: input.partnerOrgs ?? [] },
		}),

	/** Only the author or an admin can delete a post. */
	deletePost: async (id: string) => {
		const res = await apiRequest<{ ok: boolean }>(
			`/v1/community/posts/${encodeURIComponent(id)}`,
			{ method: "DELETE" },
		);
		return res.ok;
	},

	/** Sets "interested" or "willing"; choosing the same status again clears it. */
	toggleRsvp: (postId: string, status: RsvpStatus) =>
		apiRequest<CommunityPost | null>(
			`/v1/community/posts/${encodeURIComponent(postId)}/rsvp`,
			{ method: "POST", body: { status } },
		),

	addComment: (postId: string, body: string) =>
		apiRequest<CommunityPost | null>(
			`/v1/community/posts/${encodeURIComponent(postId)}/comments`,
			{ method: "POST", body: { body } },
		),

	deleteComment: (postId: string, commentId: string) =>
		apiRequest<CommunityPost | null>(
			`/v1/community/posts/${encodeURIComponent(postId)}/comments/${encodeURIComponent(commentId)}`,
			{ method: "DELETE" },
		),

	/** Adds or removes a partner organization. Only the author or an admin may. */
	togglePartnerOrg: (postId: string, orgName: string) =>
		apiRequest<CommunityPost | null>(
			`/v1/community/posts/${encodeURIComponent(postId)}/partners`,
			{ method: "POST", body: { orgName } },
		),
};
