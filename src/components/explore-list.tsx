import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import Animated from "react-native-reanimated";

import { ExploreViewToggle } from "@/components/explore-controls";
import { ActiveBroadcastCard } from "@/components/home/active-broadcast-card";
import { ListingCard } from "@/components/listing-card";
import { LocationPrompt } from "@/components/location-prompt";
import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListRow } from "@/components/ui/ListRow";
import { LoadError } from "@/components/ui/LoadError";
import { Screen } from "@/components/ui/Screen";
import { RADIUS_OPTIONS_KM, useListings } from "@/hooks/useListings";
import { useNow } from "@/hooks/useNow";
import { useStrings } from "@/i18n";
import { roleKey } from "@/lib/design-tokens";
import { minutesLeft } from "@/lib/listing-display";
import { useMotion } from "@/lib/motion";
import { selectNeedsLocation, useLocationStore } from "@/stores/location-store";
import type { FoodListing, FoodRole } from "@/types/food";

interface ExploreListProps {
	role: FoodRole;
	/** Already filtered and sorted listings. */
	listings: FoodListing[];
	initialListingId?: string;
	resetKey?: string;
	controls: ReactNode;
	hasFilters: boolean;
	onClearFilters: () => void;
}

/**
 * Text-only explore view: no WebView or map tiles, so it is fast and works offline.
 * General accounts browse nearby meals; Host accounts manage their own shared meal.
 */
export const ExploreList = ({
	role,
	listings,
	initialListingId,
	resetKey,
	controls,
	hasFilters,
	onClearFilters,
}: ExploreListProps) => {
	const motion = useMotion();
	const router = useRouter();
	const t = useStrings();
	const now = useNow();
	const isLocating = useLocationStore((s) => s.isLoading);
	const needsLocation = useLocationStore(selectNeedsLocation);
	const {
		currentBroadcast,
		broadcastFailed,
		isLoadingNearby,
		nearbyFailed,
		pending,
		radiusKm,
		setRadiusKm,
		refresh,
		extendBroadcast,
		renewBroadcast,
		togglePauseBroadcast,
		expireBroadcastNow,
	} = useListings();
	const [selectedId, setSelectedId] = useState(initialListingId ?? null);
	const [prevInitialListingId, setPrevInitialListingId] = useState(initialListingId);
	const [prevRole, setPrevRole] = useState(role);
	const [prevResetKey, setPrevResetKey] = useState(resetKey);
	if (
		initialListingId !== prevInitialListingId ||
		role !== prevRole ||
		resetKey !== prevResetKey
	) {
		setPrevInitialListingId(initialListingId);
		setPrevRole(role);
		setPrevResetKey(resetKey);
		setSelectedId(initialListingId ?? null);
	}
	const [refreshing, setRefreshing] = useState(false);
	const radiusChips = RADIUS_OPTIONS_KM.map((km) => ({ value: km, label: t.km(km) }));
	const isHost = role === "serving";

	const handleRefresh = async () => {
		setRefreshing(true);
		await refresh();
		setRefreshing(false);
	};

	const openBroadcastForm = (id?: string) =>
		router.push({ pathname: "/broadcast", params: id ? { id } : {} });

	return (
		<Screen inTab role={roleKey(role)} refreshing={refreshing} onRefresh={handleRefresh}>
			<View className="min-h-11 flex-row items-center justify-between gap-3">
				<AppText variant="title" className="flex-1" numberOfLines={1}>
					{isHost ? t.broadcast.yours : t.nearby.title}
				</AppText>
				<ExploreViewToggle />
			</View>

			{isHost && broadcastFailed ? (
				<LoadError onRetry={refresh} />
			) : isHost ? (
				<ActiveBroadcastCard
					broadcast={currentBroadcast}
					pending={pending}
					onTogglePause={(b) => togglePauseBroadcast(b.id, b.status !== "paused")}
					onExtend={(b) => extendBroadcast(b.id)}
					onEdit={(b) => openBroadcastForm(b.id)}
					onRenew={(b) => renewBroadcast(b.id)}
					onEnd={(b) => expireBroadcastNow(b.id)}
					onStart={() => openBroadcastForm()}
				/>
			) : (
				<>
					{controls}
					<ChipGroup options={radiusChips} value={radiusKm} onChange={setRadiusKm} />

					{needsLocation ? (
						<LocationPrompt />
					) : nearbyFailed ? (
						<LoadError onRetry={refresh} />
					) : isLocating || isLoadingNearby ? (
						<Card className="flex-row items-center gap-3">
							<ActivityIndicator size="small" colorClassName="accent-accent" />
							<AppText variant="callout" tone="muted" className="flex-1">
								{isLocating ? t.nearby.finding : t.nearby.loading}
							</AppText>
						</Card>
					) : listings.length === 0 ? (
						<Card>
							<EmptyState
								icon="restaurant-outline"
								title={hasFilters ? t.explore.noResults : t.nearby.empty(radiusKm)}
								hint={hasFilters ? undefined : t.nearby.emptyHint}
								action={
									hasFilters ? (
										<Button
											className="self-center"
											size="compact"
											icon="close"
											label={t.explore.clearFilters}
											onPress={onClearFilters}
										/>
									) : undefined
								}
							/>
						</Card>
					) : (
						<View className="gap-2">
							{listings.map((item) => (
								<Animated.View
									key={item.id}
									entering={motion.fadeIn}
									layout={motion.layout}
								>
									{item.id === selectedId ? (
										<ListingCard listing={item} onClose={() => setSelectedId(null)} />
									) : (
										<Card className="rounded-3xl px-4 py-1.5">
											<ListRow
												icon="restaurant-outline"
												title={item.title}
												subtitle={[
													item.distanceKm !== undefined
														? t.kmAway(item.distanceKm.toFixed(1))
														: t.common.nearby,
													t.timeLeft(minutesLeft(item, now)),
												].join(" · ")}
												trailing={
													<Badge label={t.left(item.remainingServings)} tone="accent" />
												}
												onPress={() => setSelectedId(item.id)}
											/>
										</Card>
									)}
								</Animated.View>
							))}
						</View>
					)}
				</>
			)}
		</Screen>
	);
};
