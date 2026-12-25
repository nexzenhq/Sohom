import { Pressable, View } from "react-native";

import { cn } from "@/lib/cn";

import { AppText } from "./AppText";

export interface ChipProps {
	label: string;
	selected?: boolean;
	onPress: () => void;
}

/** Small selectable pill. */
export function Chip({ label, selected, onPress }: ChipProps) {
	return (
		<Pressable
			accessibilityRole="button"
			accessibilityState={{ selected }}
			onPress={onPress}
			hitSlop={4}
			className={cn(
				"min-h-8 items-center justify-center rounded-full px-3.5 active:opacity-70",
				selected ? "bg-accent" : "bg-raised",
			)}
		>
			<AppText
				variant="caption"
				className={cn(
					"font-sans-semibold",
					selected ? "text-accent-foreground" : "text-muted",
				)}
			>
				{label}
			</AppText>
		</Pressable>
	);
}

export interface ChipGroupProps<T> {
	options: readonly { value: T; label: string }[];
	value: T;
	onChange: (value: T) => void;
	className?: string;
}

/** Single-select row of chips. */
export function ChipGroup<T>({ options, value, onChange, className }: ChipGroupProps<T>) {
	return (
		<View className={cn("flex-row flex-wrap gap-2", className)}>
			{options.map((option) => (
				<Chip
					key={String(option.value)}
					label={option.label}
					selected={option.value === value}
					onPress={() => onChange(option.value)}
				/>
			))}
		</View>
	);
}
