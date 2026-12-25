import { useRouter } from "expo-router";
import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { IconButton } from "@/components/ui/IconButton";
import { RoleScope } from "@/components/ui/Screen";
import { RADIUS_OPTIONS_KM, useListings } from "@/hooks/useListings";
import { ROLE_THEMES, roleKey } from "@/lib/design-tokens";
import { useLocationStore } from "@/stores/location-store";
import { useSessionStore } from "@/stores/session-store";

const RADIUS_CHIPS = RADIUS_OPTIONS_KM.map((km) => ({ value: km, label: `${km} km` }));

export interface LiveMapViewProps {
	initialListingId?: string;
	initialMode?: string;
}

/** Web fallback: an embedded OSM iframe plus location and radius info. */
export const LiveMapView = ({ initialMode }: LiveMapViewProps) => {
	const router = useRouter();
	const role = useSessionStore((s) => s.role);
	const activeRole =
		initialMode === "looking" || initialMode === "serving" ? initialMode : role;
	const location = useLocationStore();
	const { listings, radiusKm, setRadiusKm } = useListings();

	const lat = location.coords?.latitude ?? 23.8103;
	const lng = location.coords?.longitude ?? 90.4125;
	const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.01},${lat - 0.01},${lng + 0.01},${lat + 0.01}&layer=mapnik&marker=${lat},${lng}`;

	return (
		<RoleScope role={roleKey(activeRole)}>
			<View className="flex-1 gap-3 bg-screen p-4">
				<View className="flex-row items-center gap-3">
					<IconButton
						icon="chevron-back"
						accessibilityLabel="Go back"
						variant="card"
						onPress={() => router.back()}
					/>
					<AppText variant="headline">{ROLE_THEMES[roleKey(activeRole)].label}</AppText>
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
							? "Location is blocked in this browser."
							: location.isLoading
								? "Finding your location..."
								: `${listings.length} meals within ${radiusKm} km`}
					</AppText>
					<ChipGroup options={RADIUS_CHIPS} value={radiusKm} onChange={setRadiusKm} />
				</Card>
			</View>
		</RoleScope>
	);
};
