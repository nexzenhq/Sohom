import { ActivityIndicator, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { ListRow } from "@/components/ui/ListRow";
import { RADIUS_OPTIONS_KM } from "@/stores/radius-store";
import type { FoodListing } from "@/types/food";

const RADIUS_CHIPS = RADIUS_OPTIONS_KM.map((km) => ({ value: km, label: `${km} km` }));

interface QuickNearbyCardProps {
	listings: FoodListing[];
	radiusKm: number;
	isLocating: boolean;
	onRadiusChange: (km: number) => void;
	onOpenListing: (listing: FoodListing) => void;
}

/** The closest active meals, with a radius picker. */
export const QuickNearbyCard = ({
	listings,
	radiusKm,
	isLocating,
	onRadiusChange,
	onOpenListing,
}: QuickNearbyCardProps) => {
	return (
		<Card className="gap-2.5 p-4">
			<AppText variant="headline">Nearby meals</AppText>
			<ChipGroup options={RADIUS_CHIPS} value={radiusKm} onChange={onRadiusChange} />

			{listings.length === 0 ? (
				<View className="flex-row items-center gap-3 py-2">
					{isLocating ? (
						<ActivityIndicator size="small" colorClassName="accent-accent" />
					) : null}
					<AppText variant="caption" tone="muted" className="flex-1">
						{isLocating
							? "Finding your location..."
							: `No meals within ${radiusKm} km right now. Try a wider radius.`}
					</AppText>
				</View>
			) : (
				<View>
					{listings.map((item) => (
						<ListRow
							key={item.id}
							icon="restaurant-outline"
							title={item.title}
							subtitle={`${
								item.distanceKm !== undefined
									? `${item.distanceKm.toFixed(1)} km away`
									: "Nearby"
							} · ${item.remainingServings} left`}
							onPress={() => onOpenListing(item)}
						/>
					))}
				</View>
			)}
		</Card>
	);
};
