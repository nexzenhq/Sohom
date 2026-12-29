import { View } from "react-native";

import { cn } from "@/lib/cn";

import { AppText } from "./AppText";

const TONE_CLASSES = {
	accent: ["bg-raised", "text-accent", "bg-accent"],
	success: ["bg-success/15", "text-success", "bg-success"],
	warning: ["bg-warning/15", "text-warning", "bg-warning"],
	danger: ["bg-danger/15", "text-danger", "bg-danger"],
	neutral: ["bg-raised", "text-muted", "bg-subtle"],
} as const;

export type BadgeTone = keyof typeof TONE_CLASSES;

export interface BadgeProps {
	label: string;
	tone?: BadgeTone;
	/** Shows a status dot before the label. */
	dot?: boolean;
}

/** Tiny status pill, e.g. "Active" or "Paused". */
export const Badge = ({ label, tone = "neutral", dot }: BadgeProps) => {
	const [containerClass, textClass, dotClass] = TONE_CLASSES[tone];
	// The outer row keeps the pill at its own width in a column, and centered in a row.
	return (
		<View className="flex-row">
			<View
				className={cn(
					"flex-row items-center gap-1.5 rounded-full px-2.5 py-1",
					containerClass,
				)}
			>
				{dot ? <View className={cn("size-1.5 rounded-full", dotClass)} /> : null}
				<AppText variant="label" className={textClass}>
					{label}
				</AppText>
			</View>
		</View>
	);
};
