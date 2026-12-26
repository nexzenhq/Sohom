import { useRouter } from "expo-router";
import { Linking, View } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition } from "react-native-reanimated";

import { useOpenDirections } from "@/components/listing-card";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ListRow } from "@/components/ui/ListRow";
import type { ListingsPending } from "@/hooks/useListings";
import { useNow } from "@/hooks/useNow";
import { useStrings } from "@/i18n";
import { minutesLeft, waitingPins } from "@/lib/listing-display";
import { MAX_TRIP_STOPS, orderStops, tripUrl } from "@/lib/trip";
import { useLocationStore } from "@/stores/location-store";
import { useNoticeStore } from "@/stores/notice-store";
import { selectUsername, useSessionStore } from "@/stores/session-store";
import type { FoodListing } from "@/types/food";

interface MyPickupsCardProps {
	claims: FoodListing[];
	pending: ListingsPending;
	onOpen: (listing: FoodListing) => void;
	onCancel: (listing: FoodListing) => void;
}

/** Meals the user still needs to pick up: PIN, code, directions, cancel and a trip plan. */
export const MyPickupsCard = ({
	claims,
	pending,
	onOpen,
	onCancel,
}: MyPickupsCardProps) => {
	const t = useStrings();
	const now = useNow();
	const router = useRouter();
	const openDirections = useOpenDirections();
	const username = useSessionStore(selectUsername);
	const coords = useLocationStore((s) => s.coords);
	const showNotice = useNoticeStore((s) => s.showNotice);

	const tripStops = coords ? orderStops(coords, claims).slice(0, MAX_TRIP_STOPS) : [];
	const handlePlanTrip = () => {
		if (!coords) return;
		Linking.openURL(tripUrl(coords, tripStops)).catch(() =>
			showNotice("error", t.notice.cantOpenMaps),
		);
	};

	return (
		<Card className="gap-2 p-4">
			<View className="gap-0.5">
				<AppText variant="headline">{t.pickups.title}</AppText>
				<AppText variant="caption" tone="muted">
					{t.pickups.hint}
				</AppText>
			</View>
			{claims.map((item) => (
				// Confirmed or cancelled pickups fade out and the rest slide up.
				<Animated.View
					key={item.id}
					entering={FadeIn.duration(200)}
					exiting={FadeOut.duration(200)}
					layout={LinearTransition.duration(200)}
					className="gap-1 border-t border-border pt-1"
				>
					<ListRow
						icon="bag-handle-outline"
						title={item.title}
						subtitle={[
							t.timeLeft(minutesLeft(item, now)),
							...waitingPins(item, username).map((pin) => t.handoff.pin(pin)),
						].join(" · ")}
						onPress={() => onOpen(item)}
					/>
					<View className="flex-row flex-wrap gap-2 pb-1">
						<Button
							size="compact"
							tone="primary"
							icon="qr-code-outline"
							label={t.handoff.showCode}
							onPress={() =>
								router.push({ pathname: "/pickup-code", params: { id: item.id } })
							}
						/>
						<Button
							size="compact"
							icon="navigate-outline"
							label={t.claim.directions}
							onPress={() => openDirections(item)}
						/>
						<Button
							size="compact"
							tone="danger"
							icon="close-circle-outline"
							label={t.claim.cancel}
							loading={pending.unclaim}
							onPress={() => onCancel(item)}
						/>
					</View>
				</Animated.View>
			))}

			{tripStops.length >= 2 ? (
				<View className="gap-1 border-t border-border pt-3">
					<Button
						fullWidth
						icon="git-merge-outline"
						label={t.trip.plan(tripStops.length)}
						onPress={handlePlanTrip}
					/>
					<AppText variant="caption" tone="subtle" className="text-center">
						{t.trip.hint(MAX_TRIP_STOPS)}
					</AppText>
				</View>
			) : null}
		</Card>
	);
};
