import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { useStrings } from "@/i18n";
import { cn } from "@/lib/cn";
import type { FoodListing } from "@/types/food";

interface BroadcastActionsProps {
	broadcast: FoodListing;
	isBusy: boolean;
	/** Compact pills for home cards; equal-width halves for map sheets. */
	compact?: boolean;
	onTogglePause: () => void;
	onExtend: () => void;
	onRenew: () => void;
	onStartNew: () => void;
}

/** A server's controls for their own broadcast: pause / extend while live, renew once expired. */
export const BroadcastActions = ({
	broadcast,
	isBusy,
	compact,
	onTogglePause,
	onExtend,
	onRenew,
	onStartNew,
}: BroadcastActionsProps) => {
	const t = useStrings();
	const size = compact ? "compact" : "default";
	const buttonClass = compact ? undefined : "flex-1";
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
					disabled={isBusy}
					onPress={onRenew}
				/>
				<Button
					size={size}
					className={buttonClass}
					icon="add"
					label={t.broadcast.shareNew}
					disabled={isBusy}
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
				disabled={isBusy}
				onPress={onTogglePause}
			/>
			<Button
				size={size}
				className={buttonClass}
				icon="time-outline"
				label={t.broadcast.extend}
				disabled={isBusy}
				onPress={onExtend}
			/>
		</View>
	);
};
