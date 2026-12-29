import type { ReactNode } from "react";
import { View } from "react-native";

import { cn } from "@/lib/cn";

import { PressableScale } from "./PressableScale";

export interface CardProps {
	children: ReactNode;
	/** Makes the whole card tappable. */
	onPress?: () => void;
	accessibilityLabel?: string;
	/** Draws an accent ring, for the selected tile in a group. */
	selected?: boolean;
	className?: string;
}

/** Rounded surface. Base building block for every panel in the app. */
export const Card = ({
	children,
	onPress,
	accessibilityLabel,
	selected,
	className,
}: CardProps) => {
	const classes = cn(
		"border-continuous rounded-[24px] border bg-card p-5",
		selected ? "border-accent" : "border-border",
		className,
	);

	if (!onPress) return <View className={classes}>{children}</View>;

	return (
		<PressableScale
			pressedScale={0.98}
			accessibilityRole="button"
			accessibilityLabel={accessibilityLabel}
			accessibilityState={{ selected }}
			onPress={onPress}
			className={cn(classes, "active:opacity-80")}
		>
			{children}
		</PressableScale>
	);
};
