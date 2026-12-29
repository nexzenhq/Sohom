import { type Href, useRouter } from "expo-router";
import { useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { CommunityPostCard } from "@/components/community/post-card";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { LoadError } from "@/components/ui/LoadError";
import { EmptyState } from "@/components/ui/EmptyState";
import { Screen } from "@/components/ui/Screen";
import { useCommunity } from "@/hooks/useCommunity";
import { useStrings } from "@/i18n";
import { filterPosts } from "@/lib/community";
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

/** Unified Community feed: events, discussions, NGO drives, and partner offers. */
const CommunityScreen = () => {
	const router = useRouter();
	const t = useStrings();
	const username = useSessionStore(selectUsername);
	const isAdmin = useSessionStore(selectAdminActive);
	const { posts, isLoading, loadFailed, pending, refresh, toggleRsvp } = useCommunity();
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

	const openComposer = () => router.push("/community-new" as Href);

	const openPost = (id: string) =>
		router.push(`/community-post?id=${encodeURIComponent(id)}` as Href);

	return (
		<Screen inTab role="none" refreshing={refreshing} onRefresh={handleRefresh}>
			<View className="min-h-11 flex-row items-center gap-3">
				<AppText variant="title" className="flex-1">
					{t.community.title}
				</AppText>
				{username ? (
					<Button
						size="compact"
						tone="primary"
						icon="add"
						label={t.community.newPost}
						onPress={openComposer}
					/>
				) : null}
			</View>

			<ChipGroup options={filterOptions} value={filter} onChange={setFilter} />

			{isLoading ? <ActivityIndicator colorClassName="accent-accent" /> : null}

			{loadFailed ? <LoadError onRetry={refresh} /> : null}

			{!isLoading && !loadFailed && visible.length === 0 ? (
				<Card>
					<EmptyState
						icon="chatbubbles-outline"
						title={filter === "all" ? t.community.empty : t.community.emptyFiltered}
						hint={username ? t.community.emptyHint : t.community.signedOutBanner}
						action={
							username ? null : (
								<Button
									className="self-center"
									size="compact"
									tone="primary"
									icon="log-in-outline"
									label={t.auth.signIn}
									onPress={() => router.navigate("/" as Href)}
								/>
							)
						}
					/>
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
					onOpen={() => openPost(post.id)}
					onToggleRsvp={(status) => toggleRsvp(post.id, status)}
				/>
			))}
		</Screen>
	);
};

export default CommunityScreen;
