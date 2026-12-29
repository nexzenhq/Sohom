import { useRouter } from "expo-router";
import { Linking, View } from "react-native";
import Animated from "react-native-reanimated";

import { useOpenDirections } from "@/components/listing-card";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ListRow } from "@/components/ui/ListRow";
import type { ListingsPending } from "@/hooks/useListings";
import { useNow } from "@/hooks/useNow";
import { useStrings } from "@/i18n";
import { minutesLeft, waitingPins } from "@/lib/listing-display";
import { useMotion } from "@/lib/motion";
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

/** Meals the user still needs to pick up: pass, directions, release and a trip plan. */
export const MyPickupsCard = ({
	claims,
	pending,
	onOpen,
	onCancel,
}: MyPickupsCardProps) => {
	const motion = useMotion();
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
				// Confirmed or released pickups fade out and the rest slide up.
				<Animated.View
					key={item.id}
					entering={motion.fadeIn}
					exiting={motion.fadeOut}
					layout={motion.layout}
					className="gap-2 border-t border-border pt-2"
				>
					<ListRow
						icon="bag-handle-outline"
						title={item.title}
						subtitle={[
							t.timeLeft(minutesLeft(item, now)),
							...waitingPins(item, username).map((pin) => t.handoff.pin(pin)),
						].join(" · ")}
						onPress={() => onOpen(item)}
						className="py-1"
					/>
					<View className="gap-2 pb-1">
						<Button
							fullWidth
							size="compact"
							tone="primary"
							icon="qr-code-outline"
							label={t.handoff.showCode}
							onPress={() =>
								router.push({ pathname: "/pickup-code", params: { id: item.id } })
							}
						/>
						<View className="flex-row gap-2">
							<Button
								className="flex-1 px-3"
								size="compact"
								icon="navigate-outline"
								label={t.claim.directions}
								onPress={() => openDirections(item)}
							/>
							<Button
								className="flex-1 px-3"
								size="compact"
								tone="danger"
								icon="close-circle-outline"
								label={t.claim.cancel}
								loading={pending.unclaim}
								onPress={() => onCancel(item)}
							/>
						</View>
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
