import { type Href, useRouter } from "expo-router";

import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { ListRow } from "@/components/ui/ListRow";
import { useCommunity } from "@/hooks/useCommunity";
import { useStrings } from "@/i18n";

const MAX_POSTS = 2;

/** Bottom of the home screen: the newest community posts, then ways to help. Posts are simply left out when they can't load. */
export const MoreCard = () => {
	const router = useRouter();
	const t = useStrings();
	const { posts } = useCommunity();

	return (
		<Card className="gap-1 p-4">
			<AppText variant="headline">{t.home.more}</AppText>
			{posts.slice(0, MAX_POSTS).map((post) => (
				<ListRow
					key={post.id}
					icon="chatbubbles-outline"
					title={post.title}
					subtitle={[t.community.kindLabel[post.kind], t.day(post.createdAt)].join(" · ")}
					onPress={() =>
						router.push(`/community-post?id=${encodeURIComponent(post.id)}` as Href)
					}
				/>
			))}
			<ListRow
				icon="people-outline"
				title={t.menu.volunteer}
				subtitle={t.home.volunteerHint}
				onPress={() => router.push("/volunteer" as Href)}
			/>
			<ListRow
				icon="shield-checkmark-outline"
				title={t.menu.safety}
				subtitle={t.home.safetyHint}
				onPress={() => router.push("/safety" as Href)}
			/>
		</Card>
	);
};
