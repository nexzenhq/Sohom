import { useRouter } from "expo-router";
import { useState, type ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import Animated, { FadeInDown, LinearTransition } from "react-native-reanimated";

import { ListingCard } from "@/components/listing-card";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { IconButton } from "@/components/ui/IconButton";
import { ListRow } from "@/components/ui/ListRow";
import { Screen } from "@/components/ui/Screen";
import { RADIUS_OPTIONS_KM, useListings } from "@/hooks/useListings";
import { useNow } from "@/hooks/useNow";
import { useStrings } from "@/i18n";
import { roleKey } from "@/lib/design-tokens";
import { minutesLeft } from "@/lib/listing-display";
import { useLocationStore } from "@/stores/location-store";
import type { FoodListing, FoodRole } from "@/types/food";

interface ExploreListProps {
	role: FoodRole;
	/** Already filtered and sorted listings. */
	listings: FoodListing[];
	initialListingId?: string;
	controls: ReactNode;
	hasFilters: boolean;
	onClearFilters: () => void;
}

/**
 * Text-only explore view: no WebView or map tiles, so it is fast and works offline.
 * Tapping a row expands it into the full listing card.
 */
export const ExploreList = ({
	role,
	listings,
	initialListingId,
	controls,
	hasFilters,
	onClearFilters,
}: ExploreListProps) => {
	const t = useStrings();
	const router = useRouter();
	const now = useNow();
	const isLocating = useLocationStore((s) => s.isLoading);
	const { radiusKm, setRadiusKm, refresh } = useListings();
	const [selectedId, setSelectedId] = useState(initialListingId ?? null);
	const [refreshing, setRefreshing] = useState(false);
	const radiusChips = RADIUS_OPTIONS_KM.map((km) => ({ value: km, label: t.km(km) }));

	const handleRefresh = async () => {
		setRefreshing(true);
		await refresh();
		setRefreshing(false);
	};

	return (
		<Screen role={roleKey(role)} refreshing={refreshing} onRefresh={handleRefresh}>
			<View className="min-h-11 flex-row items-center gap-3">
				<IconButton
					icon="chevron-back"
					accessibilityLabel={t.common.goBack}
					variant="card"
					onPress={() => router.back()}
				/>
				<AppText variant="headline" className="flex-1">
					{t.nearby.title}
				</AppText>
			</View>

			{controls}
			<ChipGroup options={radiusChips} value={radiusKm} onChange={setRadiusKm} />

			{listings.length === 0 ? (
				<Card className="gap-3">
					<View className="flex-row items-center gap-3">
						{isLocating ? (
							<ActivityIndicator size="small" colorClassName="accent-accent" />
						) : null}
						<AppText variant="callout" tone="muted" className="flex-1">
							{isLocating
								? t.nearby.finding
								: hasFilters
									? t.explore.noResults
									: t.nearby.empty(radiusKm)}
						</AppText>
					</View>
					{hasFilters ? (
						<Button
							size="compact"
							icon="close"
							label={t.explore.clearFilters}
							onPress={onClearFilters}
						/>
					) : null}
				</Card>
			) : (
				<View className="gap-2">
					{listings.map((item, index) => (
						// Short stagger, capped so long lists don't keep animating in.
						<Animated.View
							key={item.id}
							entering={FadeInDown.delay(Math.min(index, 6) * 40).duration(220)}
							layout={LinearTransition.duration(200)}
						>
							{item.id === selectedId ? (
								<ListingCard listing={item} onClose={() => setSelectedId(null)} />
							) : (
								<Card className="px-4 py-1">
									<ListRow
										icon="restaurant-outline"
										title={item.title}
										subtitle={[
											item.distanceKm !== undefined
												? t.kmAway(item.distanceKm.toFixed(1))
												: t.common.nearby,
											t.left(item.remainingServings),
											t.timeLeft(minutesLeft(item, now)),
										].join(" · ")}
										onPress={() => setSelectedId(item.id)}
									/>
								</Card>
							)}
						</Animated.View>
					))}
				</View>
			)}
		</Screen>
	);
};
