import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

import { cn } from "@/lib/cn";

export interface CardProps {
	children: ReactNode;
	/** Makes the whole card tappable, like the suggestion tiles in the reference. */
	onPress?: () => void;
	accessibilityLabel?: string;
	/** Draws an accent ring, for the selected tile in a group. */
	selected?: boolean;
	className?: string;
}

/** Rounded dark surface. Base building block for every panel in the app. */
export function Card({
	children,
	onPress,
	accessibilityLabel,
	selected,
	className,
}: CardProps) {
	const classes = cn(
		"rounded-[28px] border bg-card p-5",
		selected ? "border-accent" : "border-border",
		className,
	);

	if (!onPress) return <View className={classes}>{children}</View>;

	return (
		<Pressable
			accessibilityRole="button"
			accessibilityLabel={accessibilityLabel}
			accessibilityState={{ selected }}
			onPress={onPress}
			className={cn(classes, "active:opacity-80")}
		>
			{children}
		</Pressable>
	);
}
