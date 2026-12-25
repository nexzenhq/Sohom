import { View } from "react-native";

import { BroadcastActions } from "@/components/broadcast-actions";
import { AppText } from "@/components/ui/AppText";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useStrings } from "@/i18n";
import type { FoodListing, ListingStatus } from "@/types/food";

const STATUS_TONE: Record<ListingStatus, BadgeTone> = {
	active: "success",
	paused: "warning",
	claimed: "neutral",
	expired: "danger",
};

interface ActiveBroadcastCardProps {
	broadcast: FoodListing | null;
	isBusy: boolean;
	onTogglePause: (broadcast: FoodListing) => void;
	onExtend: (broadcast: FoodListing) => void;
	onRenew: (broadcast: FoodListing) => void;
	onStart: () => void;
}

/** The server's current broadcast with pause / extend / renew actions, or a start prompt. */
export const ActiveBroadcastCard = ({
	broadcast,
	isBusy,
	onTogglePause,
	onExtend,
	onRenew,
	onStart,
}: ActiveBroadcastCardProps) => {
	const t = useStrings();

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
			<View className="flex-row items-start justify-between gap-3">
				<View className="flex-1 gap-0.5">
					<AppText variant="label" tone="muted">
						{t.broadcast.yours}
					</AppText>
					<AppText variant="headline">{broadcast.title}</AppText>
				</View>
				<Badge
					label={t.status[broadcast.status]}
					tone={STATUS_TONE[broadcast.status]}
					dot
				/>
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

			<BroadcastActions
				compact
				broadcast={broadcast}
				isBusy={isBusy}
				onTogglePause={() => onTogglePause(broadcast)}
				onExtend={() => onExtend(broadcast)}
				onRenew={() => onRenew(broadcast)}
				onStartNew={onStart}
			/>
		</Card>
	);
};
