import { useState } from "react";
import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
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
	onEnd: () => void;
	onStartNew: () => void;
}

/**
 * A server's controls for their own broadcast: pause / extend / edit / end while live,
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
	onEnd,
	onStartNew,
}: BroadcastActionsProps) => {
	const t = useStrings();
	const [confirmingEnd, setConfirmingEnd] = useState(false);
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

	// Closed before the request, so the question is not still open on a renewed or new meal.
	const handleEnd = () => {
		setConfirmingEnd(false);
		onEnd();
	};

	if (confirmingEnd) {
		const waiting = broadcast.claims.filter((c) => c.pickedUpAt === null).length;
		return (
			<View className="gap-2">
				<AppText variant="callout">
					{waiting > 0 ? t.broadcast.endWaiting(waiting) : t.broadcast.endConfirm}
				</AppText>
				<View className={rowClass}>
					<Button
						size={size}
						className={buttonClass}
						tone="danger"
						icon="stop-circle-outline"
						label={t.broadcast.end}
						onPress={handleEnd}
					/>
					<Button
						size={size}
						className={buttonClass}
						label={t.broadcast.keep}
						onPress={() => setConfirmingEnd(false)}
					/>
				</View>
			</View>
		);
	}

	const isPaused = broadcast.status === "paused";
	return (
		<View className="gap-2">
			<View className={rowClass}>
				{broadcast.status === "claimed" ? null : (
					<Button
						size={size}
						className={buttonClass}
						icon={isPaused ? "play" : "pause"}
						label={isPaused ? t.broadcast.resume : t.broadcast.pause}
						loading={pending.pause}
						onPress={onTogglePause}
					/>
				)}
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
			<Button
				size={size}
				className={compact ? undefined : "w-full"}
				tone="danger"
				icon="stop-circle-outline"
				label={t.broadcast.end}
				loading={pending.expire}
				onPress={() => setConfirmingEnd(true)}
			/>
		</View>
	);
};
