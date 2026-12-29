import { ActivityIndicator, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { EmptyState } from "@/components/ui/EmptyState";
import { ListRow } from "@/components/ui/ListRow";
import { useNow } from "@/hooks/useNow";
import { useStrings } from "@/i18n";
import { minutesLeft } from "@/lib/listing-display";
import { RADIUS_OPTIONS_KM } from "@/stores/radius-store";
import type { FoodListing } from "@/types/food";

interface QuickNearbyCardProps {
	listings: FoodListing[];
	radiusKm: number;
	isLocating: boolean;
	isLoading: boolean;
	onRadiusChange: (km: number) => void;
	onOpenListing: (listing: FoodListing) => void;
}

/** The closest active meals, with a radius picker. */
export const QuickNearbyCard = ({
	listings,
	radiusKm,
	isLocating,
	isLoading,
	onRadiusChange,
	onOpenListing,
}: QuickNearbyCardProps) => {
	const t = useStrings();
	const now = useNow();
	const radiusChips = RADIUS_OPTIONS_KM.map((km) => ({ value: km, label: t.km(km) }));

	return (
		<Card className="gap-2.5 p-4">
			<AppText variant="headline">{t.nearby.title}</AppText>
			<ChipGroup options={radiusChips} value={radiusKm} onChange={onRadiusChange} />

			{isLocating || isLoading ? (
				<View className="flex-row items-center gap-3 py-2">
					<ActivityIndicator size="small" colorClassName="accent-accent" />
					<AppText variant="caption" tone="muted" className="flex-1">
						{isLocating ? t.nearby.finding : t.nearby.loading}
					</AppText>
				</View>
			) : listings.length === 0 ? (
				<EmptyState
					icon="restaurant-outline"
					title={t.nearby.empty(radiusKm)}
					hint={t.nearby.emptyHint}
				/>
			) : (
				<View>
					{listings.map((item) => (
						<ListRow
							key={item.id}
							icon="restaurant-outline"
							title={item.title}
							subtitle={[
								item.distanceKm !== undefined
									? t.kmAway(item.distanceKm.toFixed(1))
									: t.common.nearby,
								t.timeLeft(minutesLeft(item, now)),
							].join(" · ")}
							trailing={<Badge label={t.left(item.remainingServings)} tone="accent" />}
							onPress={() => onOpenListing(item)}
						/>
					))}
				</View>
			)}
		</Card>
	);
};
