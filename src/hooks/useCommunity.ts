import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useStrings } from "@/i18n";
import { communityRepository, type CreateCommunityPostInput } from "@/services/community";
import { useNoticeStore } from "@/stores/notice-store";
import { selectUsername, useSessionStore } from "@/stores/session-store";
import type { CommunityPost, RsvpStatus } from "@/types/community";

const communityKey = ["community"] as const;
const EMPTY_POSTS: CommunityPost[] = [];

/** Community posts and mutations. Follows the same `pending.<action>` pattern as listings. */
export const useCommunity = () => {
	const queryClient = useQueryClient();
	const t = useStrings();
	const username = useSessionStore(selectUsername);
	const showNotice = useNoticeStore((s) => s.showNotice);

	const postsQuery = useQuery({
		queryKey: communityKey,
		queryFn: communityRepository.listPosts,
	});

	const defaults = {
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: communityKey });
		},
		onError: (error: Error) => {
			if (__DEV__) console.warn("[community] action failed", error);
			showNotice("error", t.notice.actionFailed);
		},
	};

	const createMutation = useMutation({
		...defaults,
		mutationFn: (input: CreateCommunityPostInput) =>
			communityRepository.createPost(input),
		onSuccess: () => showNotice("success", t.notice.communityPosted),
	});

	const deleteMutation = useMutation({
		...defaults,
		mutationFn: ({ id, author }: { id: string; author: string }) =>
			communityRepository.deletePost(id, author),
		onSuccess: (deleted) => {
			if (deleted) showNotice("info", t.notice.communityDeleted);
		},
	});

	const rsvpMutation = useMutation({
		...defaults,
		mutationFn: (args: { postId: string; username: string; status: RsvpStatus }) =>
			communityRepository.toggleRsvp(args.postId, args.username, args.status),
		onSuccess: (updated, args) => {
			if (!updated) return;
			const active = updated.rsvps.find((r) => r.username === args.username)?.status;
			if (!active) {
				showNotice("info", t.notice.rsvpCleared);
				return;
			}
			showNotice(
				"success",
				active === "willing" ? t.notice.rsvpWilling : t.notice.rsvpInterested,
			);
		},
	});

	const commentMutation = useMutation({
		...defaults,
		mutationFn: (args: { postId: string; author: string; body: string }) =>
			communityRepository.addComment(args.postId, args.author, args.body),
		onSuccess: (updated) => {
			if (updated) showNotice("success", t.notice.commentAdded);
		},
	});

	const deleteCommentMutation = useMutation({
		...defaults,
		mutationFn: (args: { postId: string; commentId: string; author: string }) =>
			communityRepository.deleteComment(args.postId, args.commentId, args.author),
		onSuccess: (updated) => {
			if (updated) showNotice("info", t.notice.commentDeleted);
		},
	});

	const partnerMutation = useMutation({
		...defaults,
		mutationFn: (args: { postId: string; orgName: string }) =>
			communityRepository.togglePartnerOrg(args.postId, args.orgName),
		onSuccess: (updated, args) => {
			if (!updated) return;
			const joined = updated.partnerOrgs.some(
				(o) => o.toLowerCase() === args.orgName.trim().toLowerCase(),
			);
			showNotice(
				joined ? "success" : "info",
				joined ? t.notice.partnerJoined : t.notice.partnerLeft,
			);
		},
	});

	const pledgeMutation = useMutation({
		...defaults,
		mutationFn: (args: { postId: string; amountBdt: number }) =>
			communityRepository.pledgeFunding(args.postId, args.amountBdt),
		onSuccess: (updated, args) => {
			if (updated) showNotice("success", t.notice.fundingPledged(args.amountBdt));
		},
	});

	const resetMutation = useMutation({
		...defaults,
		mutationFn: communityRepository.resetDemoPosts,
		onSuccess: () => showNotice("info", t.notice.communityReset),
	});

	return {
		posts: postsQuery.data ?? EMPTY_POSTS,
		isLoading: postsQuery.isLoading,
		refresh: () => queryClient.invalidateQueries({ queryKey: communityKey }),
		pending: {
			create: createMutation.isPending,
			delete: deleteMutation.isPending,
			rsvp: rsvpMutation.isPending,
			comment: commentMutation.isPending,
			deleteComment: deleteCommentMutation.isPending,
			partner: partnerMutation.isPending,
			pledge: pledgeMutation.isPending,
			reset: resetMutation.isPending,
		},
		createPost: (
			input: Omit<CreateCommunityPostInput, "author">,
			onDone?: () => void,
		) => {
			if (!username) return;
			createMutation.mutate({ ...input, author: username }, { onSuccess: onDone });
		},
		deletePost: (id: string, onDone?: () => void) => {
			if (!username) return;
			deleteMutation.mutate({ id, author: username }, { onSuccess: onDone });
		},
		toggleRsvp: (postId: string, status: RsvpStatus) => {
			if (!username) {
				showNotice("warning", t.community.signInToEngage);
				return;
			}
			rsvpMutation.mutate({ postId, username, status });
		},
		addComment: (postId: string, body: string, onDone?: () => void) => {
			if (!username) {
				showNotice("warning", t.community.signInToEngage);
				return;
			}
			commentMutation.mutate({ postId, author: username, body }, { onSuccess: onDone });
		},
		deleteComment: (postId: string, commentId: string) => {
			if (!username) return;
			deleteCommentMutation.mutate({ postId, commentId, author: username });
		},
		togglePartnerOrg: (postId: string, orgName: string, onDone?: () => void) => {
			if (!username) {
				showNotice("warning", t.community.signInToEngage);
				return;
			}
			partnerMutation.mutate({ postId, orgName }, { onSuccess: onDone });
		},
		pledgeFunding: (postId: string, amountBdt: number) => {
			if (!username) {
				showNotice("warning", t.community.signInToEngage);
				return;
			}
			pledgeMutation.mutate({ postId, amountBdt });
		},
		resetDemoPosts: () => resetMutation.mutate(),
	};
};
