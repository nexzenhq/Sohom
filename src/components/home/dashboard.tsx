import { type Href, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo } from "react";
import { View } from "react-native";

import { ActiveBroadcastCard } from "@/components/home/active-broadcast-card";
import { Hero } from "@/components/home/hero";
import { MyPickupsCard } from "@/components/home/my-pickups-card";
import { QuickNearbyCard } from "@/components/home/quick-nearby-card";
import { RecentActivityCard } from "@/components/home/recent-activity-card";
import { RoleTile } from "@/components/home/role-tiles";
import { Card } from "@/components/ui/Card";
import { ListRow } from "@/components/ui/ListRow";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { StatRow } from "@/components/ui/StatRow";
import { useCommunity } from "@/hooks/useCommunity";
import { useListings } from "@/hooks/useListings";
import { useStrings } from "@/i18n";
import { roleKey } from "@/lib/design-tokens";
import { isLive } from "@/services/listings";
import { useLocationStore } from "@/stores/location-store";
import { selectUsername, useSessionStore } from "@/stores/session-store";
import type { Role } from "@/types/food";

/** Signed-in home view. Wires listings, location and navigation into the presentational cards. */
export const Dashboard = () => {
	const router = useRouter();
	const t = useStrings();
	const role = useSessionStore((s) => s.role);
	const setRole = useSessionStore((s) => s.setRole);
	const username = useSessionStore(selectUsername);
	const isLocating = useLocationStore((s) => s.isLoading);
	const { posts: communityPosts } = useCommunity();
	const {
		listings,
		currentBroadcast,
		myClaims,
		stats,
		recentActivity,
		radiusKm,
		pending,
		refresh,
		setRadiusKm,
		extendBroadcast,
		renewBroadcast,
		togglePauseBroadcast,
		cancelClaim,
	} = useListings();

	useFocusEffect(
		useCallback(() => {
			refresh();
		}, [refresh]),
	);

	const activeListings = useMemo(
		() => listings.filter((item) => item.status === "active"),
		[listings],
	);
	const nearbyMealCount = activeListings.reduce(
		(sum, item) => sum + item.remainingServings,
		0,
	);

	const openMap = (mode: Role, listingId?: string) =>
		router.push({
			pathname: "/explore",
			params: listingId ? { mode, listingId } : { mode },
		});

	const openBroadcastForm = (id?: string) =>
		router.push({ pathname: "/broadcast", params: id ? { id } : {} });

	const handleSelectRole = (selectedRole: Role) => {
		setRole(selectedRole);
		openMap(selectedRole);
	};

	return (
		<View className="gap-3">
			<Hero
				lead={t.home.hello}
				highlight={username ?? t.home.there}
				line={t.home.heroLine[roleKey(role)]}
				className="pt-2 pb-2"
			/>

			<View className="gap-2">
				<SectionHeader title={t.home.chooseMode} />
				<View className="flex-row gap-3">
					<RoleTile
						role="looking"
						currentRole={role}
						onSelect={handleSelectRole}
						className="flex-1"
					/>
					<RoleTile
						role="serving"
						currentRole={role}
						onSelect={handleSelectRole}
						className="flex-1"
					/>
				</View>
			</View>

			{/* Sharing stats and your broadcast belong to serving mode only. */}
			{role === "serving" ? (
				<Card className="px-4 py-3.5">
					<StatRow
						stats={[
							{ label: t.home.mealsNearby, value: t.num(nearbyMealCount) },
							{
								label: t.home.youreSharing,
								value: t.num(
									currentBroadcast && isLive(currentBroadcast)
										? currentBroadcast.remainingServings
										: 0,
								),
							},
							{ label: t.home.claimed, value: t.num(stats.servingsClaimed) },
						]}
					/>
				</Card>
			) : null}

			{myClaims.length > 0 && username ? (
				<MyPickupsCard
					claims={myClaims}
					pending={pending}
					onOpen={(item) => openMap("looking", item.id)}
					onCancel={(item) => cancelClaim(item.id, username)}
				/>
			) : null}

			{role === "serving" ? (
				<ActiveBroadcastCard
					broadcast={currentBroadcast}
					pending={pending}
					onTogglePause={(b) => togglePauseBroadcast(b.id, b.status !== "paused")}
					onExtend={(b) => extendBroadcast(b.id)}
					onEdit={(b) => openBroadcastForm(b.id)}
					onRenew={(b) => renewBroadcast(b.id)}
					onStart={() => openBroadcastForm()}
				/>
			) : (
				<QuickNearbyCard
					listings={activeListings.slice(0, 3)}
					radiusKm={radiusKm}
					isLocating={isLocating}
					onRadiusChange={setRadiusKm}
					onOpenListing={(item) => openMap("looking", item.id)}
				/>
			)}

			<Card className="px-4 py-2">
				<ListRow
					icon="chatbubbles-outline"
					title={t.community.homeCard.title}
					subtitle={t.community.homeCard.subtitle(communityPosts.length)}
					onPress={() => router.push("/community" as Href)}
				/>
			</Card>

			<RecentActivityCard entries={recentActivity} />
		</View>
	);
};
