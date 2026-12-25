import { View } from "react-native";

import { useOpenDirections } from "@/components/listing-card";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ListRow } from "@/components/ui/ListRow";
import type { ListingsPending } from "@/hooks/useListings";
import { useNow } from "@/hooks/useNow";
import { useStrings } from "@/i18n";
import { minutesLeft } from "@/lib/listing-display";
import type { FoodListing } from "@/types/food";

interface MyPickupsCardProps {
	claims: FoodListing[];
	pending: ListingsPending;
	onOpen: (listing: FoodListing) => void;
	onCancel: (listing: FoodListing) => void;
}

/** Meals the user claimed and still needs to pick up, with directions and cancel. */
export const MyPickupsCard = ({
	claims,
	pending,
	onOpen,
	onCancel,
}: MyPickupsCardProps) => {
	const t = useStrings();
	const now = useNow();
	const openDirections = useOpenDirections();

	return (
		<Card className="gap-2 p-4">
			<View className="gap-0.5">
				<AppText variant="headline">{t.pickups.title}</AppText>
				<AppText variant="caption" tone="muted">
					{t.pickups.hint}
				</AppText>
			</View>
			{claims.map((item) => (
				<View key={item.id} className="gap-1 border-t border-border pt-1">
					<ListRow
						icon="bag-handle-outline"
						title={item.title}
						subtitle={`${t.map.by(item.serverName)} · ${t.timeLeft(minutesLeft(item, now))}`}
						onPress={() => onOpen(item)}
					/>
					<View className="flex-row gap-2 pb-1">
						<Button
							size="compact"
							tone="primary"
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
				</View>
			))}
		</Card>
	);
};
