import { View } from "react-native";

import { BroadcastActions } from "@/components/broadcast-actions";
import {
	ConfirmPickupButton,
	ListingBadges,
	useShareListing,
} from "@/components/listing-card";
import { AppText } from "@/components/ui/AppText";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import type { ListingsPending } from "@/hooks/useListings";
import { useStrings } from "@/i18n";
import { isLive } from "@/services/listings";
import type { FoodListing, ListingStatus } from "@/types/food";

const STATUS_TONE: Record<ListingStatus, BadgeTone> = {
	active: "success",
	paused: "warning",
	claimed: "neutral",
	expired: "danger",
};

interface ActiveBroadcastCardProps {
	broadcast: FoodListing | null;
	pending: ListingsPending;
	onTogglePause: (broadcast: FoodListing) => void;
	onExtend: (broadcast: FoodListing) => void;
	onEdit: (broadcast: FoodListing) => void;
	onRenew: (broadcast: FoodListing) => void;
	onEnd: (broadcast: FoodListing) => void;
	onStart: () => void;
}

/** The server's current meal with its actions, or a start prompt. */
export const ActiveBroadcastCard = ({
	broadcast,
	pending,
	onTogglePause,
	onExtend,
	onEdit,
	onRenew,
	onEnd,
	onStart,
}: ActiveBroadcastCardProps) => {
	const t = useStrings();
	const shareListing = useShareListing();

	if (!broadcast) {
		return (
			<Card className="gap-3 p-4">
				<View className="gap-1">
					<AppText variant="headline">{t.broadcast.noMealYet}</AppText>
					<AppText variant="caption" tone="muted">
						{t.broadcast.noMealHint}
					</AppText>
				</View>
				<Button
					label={t.broadcast.startSharing}
					icon="add"
					tone="primary"
					onPress={onStart}
				/>
			</Card>
		);
	}

	const left = broadcast.remainingServings;
	return (
		<Card className="gap-3 p-4">
			<View className="flex-row items-start justify-between gap-2">
				<View className="flex-1 gap-0.5">
					<AppText variant="label" tone="muted">
						{t.broadcast.yours}
					</AppText>
					<AppText variant="headline">{broadcast.title}</AppText>
				</View>
				<View className="flex-row items-center gap-1.5">
					{isLive(broadcast) ? (
						<>
							<Badge
								label={t.status[broadcast.status]}
								tone={STATUS_TONE[broadcast.status]}
								dot
							/>
							<IconButton
								icon="share-social-outline"
								accessibilityLabel={t.claim.share}
								onPress={() => shareListing(broadcast)}
							/>
						</>
					) : null}
				</View>
			</View>

			<View className="gap-1.5">
				<View className="h-2 overflow-hidden rounded-full bg-well">
					<View
						className="h-full rounded-full bg-accent"
						style={{ width: `${(left / Math.max(broadcast.servings, 1)) * 100}%` }}
					/>
				</View>
				<AppText variant="caption" tone="muted">
					{t.broadcast.servingsLeft(left, broadcast.servings)}
				</AppText>
			</View>

			<ListingBadges listing={broadcast} />

			<BroadcastActions
				compact
				broadcast={broadcast}
				pending={pending}
				onTogglePause={() => onTogglePause(broadcast)}
				onExtend={() => onExtend(broadcast)}
				onEdit={() => onEdit(broadcast)}
				onRenew={() => onRenew(broadcast)}
				onEnd={() => onEnd(broadcast)}
				onStartNew={onStart}
			/>

			<ConfirmPickupButton listing={broadcast} />
		</Card>
	);
};
