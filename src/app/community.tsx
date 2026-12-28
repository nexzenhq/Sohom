import { type Href, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { CommunityPostCard } from "@/components/community/post-card";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { IconButton } from "@/components/ui/IconButton";
import { Screen } from "@/components/ui/Screen";
import { useCommunity } from "@/hooks/useCommunity";
import { useStrings } from "@/i18n";
import { filterPosts } from "@/lib/community";
import { isRemoteApiEnabled } from "@/services/api";
import {
	selectAdminActive,
	selectUsername,
	useSessionStore,
} from "@/stores/session-store";
import type { CommunityFilter } from "@/types/community";

const FILTER_ORDER: readonly CommunityFilter[] = [
	"all",
	"help",
	"discussion",
	"ngo_campaign",
	"sponsor",
];

/** Unified Community feed: help calls, flood/goodwill talks, NGO collabs, and sponsor ads. */
const CommunityScreen = () => {
	const router = useRouter();
	const t = useStrings();
	const username = useSessionStore(selectUsername);
	const isAdmin = useSessionStore(selectAdminActive);
	const { posts, isLoading, pending, refresh, toggleRsvp, deletePost, resetDemoPosts } =
		useCommunity();
	const [filter, setFilter] = useState<CommunityFilter>("all");
	const [refreshing, setRefreshing] = useState(false);

	const visible = filterPosts(posts, filter);
	const filterOptions = FILTER_ORDER.map((value) => ({
		value,
		label: t.community.filters[value],
	}));

	const handleRefresh = async () => {
		setRefreshing(true);
		await refresh();
		setRefreshing(false);
	};

	const openPost = (id: string) =>
		router.push(`/community-post?id=${encodeURIComponent(id)}` as Href);

	return (
		<Screen role="none" refreshing={refreshing} onRefresh={handleRefresh}>
			<View className="min-h-11 flex-row items-center gap-3">
				<IconButton
					icon="chevron-back"
					accessibilityLabel={t.common.goBack}
					variant="card"
					onPress={() => router.back()}
				/>
				<View className="flex-1">
					<AppText variant="headline">{t.community.title}</AppText>
					<AppText variant="caption" tone="muted" numberOfLines={1}>
						{t.community.subtitle}
					</AppText>
				</View>
				<IconButton
					icon="refresh-outline"
					accessibilityLabel={t.community.resetDemo}
					variant="card"
					onPress={isRemoteApiEnabled ? handleRefresh : resetDemoPosts}
				/>
			</View>

			{!isRemoteApiEnabled ? (
				<AppText variant="caption" tone="subtle" className="px-1">
					{t.community.demoBanner}
				</AppText>
			) : null}

			<View className="flex-row flex-wrap gap-2">
				{username ? (
					<Button
						className="flex-1"
						tone="primary"
						icon="add"
						label={t.community.newPost}
						onPress={() => router.push("/community-new" as Href)}
					/>
				) : null}
				<Button
					className={username ? undefined : "flex-1"}
					tone="secondary"
					icon="people-outline"
					label={t.community.openShifts}
					onPress={() => router.push("/volunteer" as Href)}
				/>
			</View>

			{!username ? (
				<Card>
					<AppText variant="callout" tone="muted">
						{t.community.signedOutBanner}
					</AppText>
				</Card>
			) : null}

			<ChipGroup options={filterOptions} value={filter} onChange={setFilter} />

			{isLoading ? <ActivityIndicator colorClassName="accent-accent" /> : null}

			{!isLoading && visible.length === 0 ? (
				<Card className="gap-3">
					<AppText variant="callout" tone="muted">
						{filter === "all" ? t.community.empty : t.community.emptyFiltered}
					</AppText>
					{filter !== "all" ? (
						<Button
							size="compact"
							tone="secondary"
							label={t.community.clearFilter}
							onPress={() => setFilter("all")}
						/>
					) : null}
				</Card>
			) : null}

			{visible.map((post) => (
				<CommunityPostCard
					key={post.id}
					post={post}
					username={username}
					isAdmin={isAdmin}
					compact
					rsvpLoading={pending.rsvp}
					deleteLoading={pending.delete}
					onOpen={() => openPost(post.id)}
					onToggleRsvp={(status) => toggleRsvp(post.id, status)}
					onDelete={() => deletePost(post.id)}
				/>
			))}
		</Screen>
	);
};

export default CommunityScreen;
