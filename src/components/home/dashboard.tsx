import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo } from "react";
import { View } from "react-native";

import { ActiveBroadcastCard } from "@/components/home/active-broadcast-card";
import { Hero } from "@/components/home/hero";
import { QuickActions } from "@/components/home/quick-actions";
import { QuickNearbyCard } from "@/components/home/quick-nearby-card";
import { RecentActivityCard } from "@/components/home/recent-activity-card";
import { RoleTile } from "@/components/home/role-tiles";
import { Card } from "@/components/ui/Card";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { StatRow } from "@/components/ui/StatRow";
import { useAppState } from "@/context/app-context";
import { useListings } from "@/hooks/useListings";
import { useLocationStore } from "@/stores/location-store";
import type { FoodRole, Role } from "@/types/food";

const HERO_LINE: Record<NonNullable<FoodRole> | "none", string> = {
	none: "What's the plan today?",
	looking: "Hungry? Food is nearby.",
	serving: "Ready to share a meal?",
};

/** Signed-in home view. Wires listings, location and navigation into the presentational cards. */
export function Dashboard() {
	const router = useRouter();
	const { role, setRole, username } = useAppState();
	const isLocating = useLocationStore((s) => s.isLoading);
	const {
		listings,
		activeBroadcast,
		stats,
		recentActivity,
		radiusKm,
		isBusy,
		refresh,
		setRadiusKm,
		extendBroadcast,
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

	const handleSelectRole = async (selectedRole: Role) => {
		await setRole(selectedRole);
		openMap(selectedRole);
	};

	return (
		<>
			<Hero
				lead="Hello"
				highlight={username ?? "there"}
				line={HERO_LINE[role ?? "none"]}
			/>

			<SectionHeader icon="sparkles-outline" title="Choose a mode" />
			<View className="flex-row gap-3">
				<RoleTile
					role="looking"
					currentRole={role}
					onSelect={handleSelectRole}
					className="min-h-[210px] flex-1"
				/>
				<View className="flex-1 gap-3">
					<RoleTile
						role="serving"
						currentRole={role}
						onSelect={handleSelectRole}
						className="flex-1"
					/>
					<QuickActions
						onOpenMap={() => openMap(role ?? "looking")}
						onOpenProfile={() => router.push("/profile")}
						onRefresh={refresh}
					/>
				</View>
			</View>

			<Card>
				<StatRow
					stats={[
						{ label: "Meals nearby", value: nearbyMealCount },
						{ label: "You're sharing", value: activeBroadcast?.remainingServings ?? 0 },
						{ label: "Claimed", value: stats.servingsClaimed },
					]}
				/>
			</Card>

			{role === "serving" || activeBroadcast ? (
				<ActiveBroadcastCard
					broadcast={activeBroadcast}
					isBusy={isBusy}
					onTogglePause={(b) => togglePauseBroadcast(b.id, b.status !== "paused")}
					onExtend={(b) => extendBroadcast(b.id)}
					onEdit={(b) => openMap("serving", b.id)}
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
		</>
	);
}
