import { useRouter } from "expo-router";
import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { IconButton } from "@/components/ui/IconButton";
import { RoleScope } from "@/components/ui/Screen";
import { RADIUS_OPTIONS_KM, useListings } from "@/hooks/useListings";
import { useStrings } from "@/i18n";
import { roleKey } from "@/lib/design-tokens";
import { useLocationStore } from "@/stores/location-store";
import { useSessionStore } from "@/stores/session-store";

export interface LiveMapViewProps {
	initialListingId?: string;
	initialMode?: string;
}

/** Web fallback: an embedded OSM iframe plus location and radius info. */
export const LiveMapView = ({ initialMode }: LiveMapViewProps) => {
	const router = useRouter();
	const t = useStrings();
	const role = useSessionStore((s) => s.role);
	const activeRole =
		initialMode === "looking" || initialMode === "serving" ? initialMode : role;
	const location = useLocationStore();
	const { listings, radiusKm, setRadiusKm } = useListings();
	const radiusChips = RADIUS_OPTIONS_KM.map((km) => ({ value: km, label: t.km(km) }));

	const lat = location.coords?.latitude ?? 23.8103;
	const lng = location.coords?.longitude ?? 90.4125;
	const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.01},${lat - 0.01},${lng + 0.01},${lat + 0.01}&layer=mapnik&marker=${lat},${lng}`;

	return (
		<RoleScope role={roleKey(activeRole)}>
			<View className="flex-1 gap-3 bg-screen p-4">
				<View className="flex-row items-center gap-3">
					<IconButton
						icon="chevron-back"
						accessibilityLabel={t.common.goBack}
						variant="card"
						onPress={() => router.back()}
					/>
					<AppText variant="headline">{t.role[roleKey(activeRole)]}</AppText>
				</View>
				<View className="flex-1 overflow-hidden rounded-[28px] border border-border">
					<iframe
						title="OpenStreetMap live location"
						src={osmUrl}
						style={{ width: "100%", height: "100%", border: 0 }}
					/>
				</View>
				<Card className="gap-3">
					<AppText variant="callout" tone="muted">
						{location.permission === "denied"
							? t.map.webBlocked
							: location.isLoading
								? t.nearby.finding
								: t.map.webMealsWithin(listings.length, radiusKm)}
					</AppText>
					<ChipGroup options={radiusChips} value={radiusKm} onChange={setRadiusKm} />
				</Card>
			</View>
		</RoleScope>
	);
};
