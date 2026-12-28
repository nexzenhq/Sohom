import { Linking, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useStrings } from "@/i18n";
import {
	countRsvps,
	fundingProgressPct,
	safeExternalUrl,
	supportsRsvp,
	userRsvpStatus,
} from "@/lib/community";
import { useNoticeStore } from "@/stores/notice-store";
import type { CommunityPost, PostKind, RsvpStatus } from "@/types/community";

const KIND_BADGE_TONE: Record<PostKind, BadgeTone> = {
	help: "accent",
	discussion: "neutral",
	ngo_campaign: "success",
	sponsor: "warning",
};

interface CommunityPostCardProps {
	post: CommunityPost;
	username: string | null;
	isAdmin?: boolean;
	compact?: boolean;
	rsvpLoading?: boolean;
	deleteLoading?: boolean;
	onOpen?: () => void;
	onToggleRsvp: (status: RsvpStatus) => void;
	onDelete?: () => void;
}

/** Shared card for feed previews and the full discussion view across all four post kinds. */
export const CommunityPostCard = ({
	post,
	username,
	isAdmin = false,
	compact = false,
	rsvpLoading = false,
	deleteLoading = false,
	onOpen,
	onToggleRsvp,
	onDelete,
}: CommunityPostCardProps) => {
	const t = useStrings();
	const showNotice = useNoticeStore((s) => s.showNotice);
	const canDelete = (username !== null && post.author === username) || isAdmin;
	const myRsvp = userRsvpStatus(post, username);
	const counts = countRsvps(post);
	const hasFunding =
		post.kind === "ngo_campaign" &&
		post.fundingGoalBdt !== undefined &&
		post.fundingGoalBdt > 0;
	const progressPct = hasFunding
		? fundingProgressPct(post.fundingRaisedBdt, post.fundingGoalBdt)
		: 0;

	const metaParts = [
		post.orgName ?? t.community.by(post.author),
		post.area,
		t.day(post.createdAt),
	].filter(Boolean);

	const handleSponsorCta = () => {
		const url = safeExternalUrl(post.ctaUrl);
		if (!url) {
			showNotice("info", t.notice.sponsorDemoCta);
			return;
		}
		Linking.openURL(url).catch(() => showNotice("info", t.notice.sponsorDemoCta));
	};

	return (
		<Card className="gap-3">
			<View className="flex-row flex-wrap items-center justify-between gap-2">
				<Badge
					label={t.community.kindLabel[post.kind]}
					tone={KIND_BADGE_TONE[post.kind]}
					dot
				/>
				{post.whenLabel ? (
					<AppText variant="label" tone="subtle">
						{post.whenLabel}
					</AppText>
				) : null}
			</View>

			<View className="gap-1">
				<AppText variant="headline">{post.title}</AppText>
				<AppText variant="caption" tone="subtle">
					{metaParts.join(" · ")}
				</AppText>
			</View>

			<AppText variant="callout" tone="muted" numberOfLines={compact ? 4 : undefined}>
				{post.body}
			</AppText>

			{post.kind === "ngo_campaign" && post.partnerOrgs.length > 0 ? (
				<View className="gap-1.5">
					<AppText variant="label" tone="subtle">
						{t.community.ngo.partners}
					</AppText>
					<View className="flex-row flex-wrap gap-1.5">
						{post.partnerOrgs.map((org) => (
							<Badge key={org} label={org} tone="neutral" />
						))}
					</View>
				</View>
			) : null}

			{hasFunding && post.fundingGoalBdt ? (
				<View className="gap-1.5 rounded-2xl bg-well p-3">
					<AppText variant="label" tone="muted">
						{t.community.ngo.fundingTitle}
					</AppText>
					<View className="h-2 overflow-hidden rounded-full bg-raised">
						<View
							className="h-full rounded-full bg-success"
							style={{ width: `${progressPct}%` }}
						/>
					</View>
					<AppText variant="caption" tone="subtle">
						{t.community.ngo.fundingProgress(
							(post.fundingRaisedBdt ?? 0).toLocaleString(),
							post.fundingGoalBdt.toLocaleString(),
							progressPct,
						)}
					</AppText>
				</View>
			) : null}

			{post.kind === "sponsor" ? (
				<Button
					size="compact"
					tone="primary"
					icon="open-outline"
					label={post.ctaLabel || t.community.sponsor.defaultCta}
					onPress={handleSponsorCta}
				/>
			) : null}

			{supportsRsvp(post.kind) ? (
				<View className="gap-2 border-t border-border pt-3">
					<View className="flex-row flex-wrap gap-2">
						<Button
							size="compact"
							tone={myRsvp === "willing" ? "primary" : "secondary"}
							icon={myRsvp === "willing" ? "checkmark-circle" : "hand-right-outline"}
							label={t.community.rsvp.willing}
							loading={rsvpLoading}
							onPress={() => onToggleRsvp("willing")}
						/>
						<Button
							size="compact"
							tone={myRsvp === "interested" ? "primary" : "secondary"}
							icon={myRsvp === "interested" ? "star" : "star-outline"}
							label={t.community.rsvp.interested}
							loading={rsvpLoading}
							onPress={() => onToggleRsvp("interested")}
						/>
					</View>
					<AppText variant="caption" tone="subtle">
						{[
							t.community.rsvp.willingCount(counts.willing),
							t.community.rsvp.interestedCount(counts.interested),
						].join(" · ")}
					</AppText>
				</View>
			) : null}

			<View className="flex-row flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
				{onOpen ? (
					<Button
						size="compact"
						tone="ghost"
						icon="chatbubble-outline"
						label={t.community.comments.count(post.comments.length)}
						onPress={onOpen}
					/>
				) : (
					<AppText variant="caption" tone="subtle">
						{t.community.comments.count(post.comments.length)}
					</AppText>
				)}

				{canDelete && onDelete ? (
					<Button
						size="compact"
						tone="danger"
						icon="trash-outline"
						label={t.community.deletePost}
						loading={deleteLoading}
						onPress={onDelete}
					/>
				) : null}
			</View>
		</Card>
	);
};
