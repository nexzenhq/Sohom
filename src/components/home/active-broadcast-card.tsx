import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Badge, type BadgeTone } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { FoodListing, ListingStatus } from "@/types/food";

const STATUS_BADGE: Record<ListingStatus, { label: string; tone: BadgeTone }> = {
	active: { label: "Live", tone: "success" },
	paused: { label: "Paused", tone: "warning" },
	claimed: { label: "All claimed", tone: "neutral" },
	expired: { label: "Expired", tone: "danger" },
};

interface ActiveBroadcastCardProps {
	broadcast: FoodListing | null;
	isBusy: boolean;
	onTogglePause: (broadcast: FoodListing) => void;
	onExtend: (broadcast: FoodListing) => void;
	onEdit: (broadcast: FoodListing) => void;
	onStart: () => void;
}

/** The server's live broadcast with pause / extend / edit actions, or a start prompt. */
export function ActiveBroadcastCard({
	broadcast,
	isBusy,
	onTogglePause,
	onExtend,
	onEdit,
	onStart,
}: ActiveBroadcastCardProps) {
	if (!broadcast) {
		return (
			<Card className="gap-4">
				<View className="gap-1">
					<AppText variant="headline">No meal shared yet</AppText>
					<AppText variant="caption" tone="muted">
						Open the map to broadcast food at your live location.
					</AppText>
				</View>
				<Button label="Start sharing" icon="add" tone="primary" onPress={onStart} />
			</Card>
		);
	}

	const left = broadcast.remainingServings;
	return (
		<Card className="gap-4">
			<View className="flex-row items-start justify-between gap-3">
				<View className="flex-1 gap-1">
					<AppText variant="label" tone="muted">
						Your broadcast
					</AppText>
					<AppText variant="headline">{broadcast.title}</AppText>
				</View>
				<Badge {...STATUS_BADGE[broadcast.status]} dot />
			</View>

			<View className="gap-2">
				<View className="h-2 overflow-hidden rounded-full bg-well">
					<View
						className="h-full rounded-full bg-accent"
						style={{ width: `${(left / Math.max(broadcast.servings, 1)) * 100}%` }}
					/>
				</View>
				<AppText variant="caption" tone="muted">
					{left} of {broadcast.servings} servings left
				</AppText>
			</View>

			<View className="flex-row flex-wrap gap-2">
				<Button
					size="compact"
					icon={broadcast.status === "paused" ? "play" : "pause"}
					label={broadcast.status === "paused" ? "Resume" : "Pause"}
					disabled={isBusy}
					onPress={() => onTogglePause(broadcast)}
				/>
				<Button
					size="compact"
					icon="time-outline"
					label="+30 min"
					disabled={isBusy}
					onPress={() => onExtend(broadcast)}
				/>
				<Button
					size="compact"
					tone="primary"
					icon="map-outline"
					label="Open on map"
					onPress={() => onEdit(broadcast)}
				/>
			</View>
		</Card>
	);
}
