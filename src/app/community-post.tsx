import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { CommunityPostCard } from "@/components/community/post-card";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import { Screen } from "@/components/ui/Screen";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { TextField } from "@/components/ui/TextField";
import { useCommunity } from "@/hooks/useCommunity";
import { useStrings } from "@/i18n";
import { supportsRsvp } from "@/lib/community";
import {
	selectAdminActive,
	selectUsername,
	useSessionStore,
} from "@/stores/session-store";

const DEMO_PLEDGE_AMOUNTS = [100, 500, 1000] as const;

/** Full post view with RSVP actions, NGO partner collab / demo funding, and discussion replies. */
const CommunityPostDetailScreen = () => {
	const { id } = useLocalSearchParams<{ id?: string }>();
	const router = useRouter();
	const t = useStrings();
	const username = useSessionStore(selectUsername);
	const isAdmin = useSessionStore(selectAdminActive);
	const {
		posts,
		pending,
		toggleRsvp,
		deletePost,
		addComment,
		deleteComment,
		togglePartnerOrg,
		pledgeFunding,
	} = useCommunity();

	const [reply, setReply] = useState("");
	const [orgInput, setOrgInput] = useState(username ?? "");

	const post = posts.find((item) => item.id === id) ?? null;

	const handleSendReply = () => {
		if (!post || !reply.trim()) return;
		addComment(post.id, reply, () => setReply(""));
	};

	const partnerTarget = orgInput.trim();
	const alreadyPartner =
		post !== null &&
		partnerTarget.length > 0 &&
		post.partnerOrgs.some((o) => o.toLowerCase() === partnerTarget.toLowerCase());

	return (
		<Screen role="none">
			<View className="min-h-11 flex-row items-center gap-3">
				<IconButton
					icon="chevron-back"
					accessibilityLabel={t.common.goBack}
					variant="card"
					onPress={() => router.back()}
				/>
				<AppText variant="headline" className="flex-1">
					{post ? t.community.kindLabel[post.kind] : t.community.title}
				</AppText>
			</View>

			{!post ? (
				<Card>
					<AppText variant="callout" tone="muted">
						{t.community.notFound}
					</AppText>
				</Card>
			) : (
				<>
					<CommunityPostCard
						post={post}
						username={username}
						isAdmin={isAdmin}
						rsvpLoading={pending.rsvp}
						deleteLoading={pending.delete}
						onToggleRsvp={(status) => toggleRsvp(post.id, status)}
						onDelete={() => deletePost(post.id, () => router.back())}
					/>

					{supportsRsvp(post.kind) ? (
						<AppText variant="caption" tone="subtle" className="px-1">
							{t.community.rsvp.tapToUndo}
						</AppText>
					) : null}

					{post.kind === "ngo_campaign" ? (
						<Card className="gap-4">
							<View className="gap-3">
								<SectionHeader title={t.community.ngo.joinTitle} icon="people-outline" />
								<TextField
									label={t.community.ngo.partners}
									icon="business-outline"
									value={orgInput}
									onChangeText={setOrgInput}
									placeholder={t.community.ngo.joinPlaceholder}
									maxLength={60}
								/>
								<Button
									size="compact"
									tone={alreadyPartner ? "danger" : "primary"}
									icon={alreadyPartner ? "exit-outline" : "add-circle-outline"}
									label={
										alreadyPartner ? t.community.ngo.leaveBtn : t.community.ngo.joinBtn
									}
									disabled={!partnerTarget}
									loading={pending.partner}
									onPress={() => togglePartnerOrg(post.id, partnerTarget)}
								/>
							</View>

							{post.fundingGoalBdt && post.fundingGoalBdt > 0 ? (
								<View className="gap-2 border-t border-border pt-4">
									<AppText variant="callout" className="font-sans-semibold">
										{t.community.ngo.pledgeTitle}
									</AppText>
									<AppText variant="caption" tone="muted">
										{t.community.ngo.pledgeHint}
									</AppText>
									<View className="flex-row flex-wrap gap-2">
										{DEMO_PLEDGE_AMOUNTS.map((amount) => (
											<Button
												key={amount}
												size="compact"
												tone="secondary"
												icon="heart-outline"
												label={t.community.ngo.pledgeAmount(amount)}
												loading={pending.pledge}
												onPress={() => pledgeFunding(post.id, amount)}
											/>
										))}
									</View>
								</View>
							) : null}
						</Card>
					) : null}

					<Card className="gap-4">
						<SectionHeader
							title={t.community.comments.title}
							icon="chatbubbles-outline"
						/>

						{post.comments.length === 0 ? (
							<AppText variant="callout" tone="muted">
								{t.community.comments.empty}
							</AppText>
						) : (
							<View className="gap-3">
								{post.comments.map((comment) => {
									const canDeleteComment = username === comment.author || isAdmin;
									return (
										<View key={comment.id} className="gap-1 rounded-2xl bg-well p-3.5">
											<View className="flex-row items-center justify-between gap-2">
												<AppText variant="caption" className="font-sans-semibold">
													{comment.author}
												</AppText>
												<AppText variant="label" tone="subtle">
													{t.day(comment.createdAt)}
												</AppText>
											</View>
											<AppText variant="callout" tone="muted">
												{comment.body}
											</AppText>
											{canDeleteComment ? (
												<Button
													size="compact"
													tone="ghost"
													icon="trash-outline"
													label={t.community.comments.delete}
													loading={pending.deleteComment}
													onPress={() => deleteComment(post.id, comment.id)}
												/>
											) : null}
										</View>
									);
								})}
							</View>
						)}

						{username ? (
							<View className="gap-3 border-t border-border pt-3">
								<TextField
									label={t.community.comments.title}
									icon="chatbubble-ellipses-outline"
									value={reply}
									onChangeText={setReply}
									placeholder={t.community.comments.placeholder}
									maxLength={280}
									multiline
								/>
								<Button
									fullWidth
									tone="primary"
									icon="send-outline"
									label={t.community.comments.send}
									disabled={reply.trim().length === 0}
									loading={pending.comment}
									onPress={handleSendReply}
								/>
							</View>
						) : (
							<AppText variant="caption" tone="muted">
								{t.community.signedOutBanner}
							</AppText>
						)}
					</Card>
				</>
			)}
		</Screen>
	);
};

export default CommunityPostDetailScreen;
