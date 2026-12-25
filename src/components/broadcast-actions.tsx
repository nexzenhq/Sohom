import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import type { ListingsPending } from "@/hooks/useListings";
import { useStrings } from "@/i18n";
import { cn } from "@/lib/cn";
import type { FoodListing } from "@/types/food";

interface BroadcastActionsProps {
	broadcast: FoodListing;
	pending: ListingsPending;
	/** Compact pills for home cards; equal-width buttons for map sheets. */
	compact?: boolean;
	onTogglePause: () => void;
	onExtend: () => void;
	onEdit: () => void;
	onRenew: () => void;
	onStartNew: () => void;
}

/**
 * A server's controls for their own broadcast: pause / extend / edit while live,
 * renew or start fresh once expired. Each button spins only while its own action runs.
 */
export const BroadcastActions = ({
	broadcast,
	pending,
	compact,
	onTogglePause,
	onExtend,
	onEdit,
	onRenew,
	onStartNew,
}: BroadcastActionsProps) => {
	const t = useStrings();
	const size = compact ? "compact" : "default";
	const buttonClass = compact ? undefined : "flex-1 px-3";
	const rowClass = cn("flex-row gap-2", compact && "flex-wrap");

	if (broadcast.status === "expired") {
		return (
			<View className={rowClass}>
				<Button
					size={size}
					className={buttonClass}
					tone="primary"
					icon="refresh"
					label={t.broadcast.renew}
					loading={pending.renew}
					onPress={onRenew}
				/>
				<Button
					size={size}
					className={buttonClass}
					icon="add"
					label={t.broadcast.shareNew}
					onPress={onStartNew}
				/>
			</View>
		);
	}

	const isPaused = broadcast.status === "paused";
	return (
		<View className={rowClass}>
			<Button
				size={size}
				className={buttonClass}
				icon={isPaused ? "play" : "pause"}
				label={isPaused ? t.broadcast.resume : t.broadcast.pause}
				loading={pending.pause}
				onPress={onTogglePause}
			/>
			<Button
				size={size}
				className={buttonClass}
				icon="time-outline"
				label={t.broadcast.extend}
				loading={pending.extend}
				onPress={onExtend}
			/>
			<Button
				size={size}
				className={buttonClass}
				icon="create-outline"
				label={t.broadcast.edit}
				onPress={onEdit}
			/>
		</View>
	);
};
