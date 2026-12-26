import { View } from "react-native";

import { AppText } from "./AppText";
import { IconButton } from "./IconButton";

export interface StepperProps {
	label: string;
	value: string;
	onLess: () => void;
	onMore: () => void;
	lessLabel: string;
	moreLabel: string;
	canLess: boolean;
	canMore: boolean;
}

/** Minus / value / plus row. Big buttons, no tiny pickers, for cheap touch screens. */
export const Stepper = ({
	label,
	value,
	onLess,
	onMore,
	lessLabel,
	moreLabel,
	canLess,
	canMore,
}: StepperProps) => (
	<View className="gap-2">
		<AppText variant="label" tone="muted" className="px-1">
			{label}
		</AppText>
		<View className="flex-row items-center gap-4">
			<IconButton
				icon="remove"
				accessibilityLabel={lessLabel}
				disabled={!canLess}
				onPress={onLess}
			/>
			<AppText
				variant="title"
				className="min-w-24 text-center"
				accessibilityLiveRegion="polite"
			>
				{value}
			</AppText>
			<IconButton
				icon="add"
				accessibilityLabel={moreLabel}
				disabled={!canMore}
				onPress={onMore}
			/>
		</View>
	</View>
);
