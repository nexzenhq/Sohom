import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo } from "react";
import { View } from "react-native";

import { ActiveBroadcastCard } from "@/components/home/active-broadcast-card";
import { Hero } from "@/components/home/hero";
import { QuickNearbyCard } from "@/components/home/quick-nearby-card";
import { RecentActivityCard } from "@/components/home/recent-activity-card";
import { RoleTile } from "@/components/home/role-tiles";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { StatRow } from "@/components/ui/StatRow";
import { useListings } from "@/hooks/useListings";
import { isLive } from "@/services/listings";
import { useLocationStore } from "@/stores/location-store";
import { selectUsername, useSessionStore } from "@/stores/session-store";
import type { FoodRole, Role } from "@/types/food";

const HERO_LINE: Record<NonNullable<FoodRole> | "none", string> = {
	none: "What's the plan today?",
	looking: "Hungry? Food is nearby.",
	serving: "Ready to share a meal?",
};

/** Signed-in home view. Wires listings, location and navigation into the presentational cards. */
export const Dashboard = () => {
	const router = useRouter();
	const role = useSessionStore((s) => s.role);
	const setRole = useSessionStore((s) => s.setRole);
	const username = useSessionStore(selectUsername);
	const isLocating = useLocationStore((s) => s.isLoading);
	const {
		listings,
		currentBroadcast,
		stats,
		recentActivity,
		radiusKm,
		isBusy,
		refresh,
		setRadiusKm,
		extendBroadcast,
		renewBroadcast,
		togglePauseBroadcast,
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

	const handleSelectRole = (selectedRole: Role) => {
		setRole(selectedRole);
		openMap(selectedRole);
	};

	return (
		<View className="gap-3">
			<Hero
				lead="Hello"
				highlight={username ?? "there"}
				line={HERO_LINE[role ?? "none"]}
				className="pt-2 pb-2"
			/>

			<View className="gap-2">
				<SectionHeader title="Choose a mode" />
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

			<Card className="px-4 py-3.5">
				<StatRow
					stats={[
						{ label: "Meals nearby", value: nearbyMealCount },
						{
							label: "You're sharing",
							value:
								currentBroadcast && isLive(currentBroadcast)
									? currentBroadcast.remainingServings
									: 0,
						},
						{ label: "Claimed", value: stats.servingsClaimed },
					]}
				/>
			</Card>

			{role === "serving" || currentBroadcast ? (
				<ActiveBroadcastCard
					broadcast={currentBroadcast}
					isBusy={isBusy}
					onTogglePause={(b) => togglePauseBroadcast(b.id, b.status !== "paused")}
					onExtend={(b) => extendBroadcast(b.id)}
					onRenew={(b) => renewBroadcast(b.id)}
					onStart={() => openMap("serving")}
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

			<RecentActivityCard entries={recentActivity} />
		</View>
	);
};
