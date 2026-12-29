import { ScrollView, View } from "react-native";

import { cn } from "@/lib/cn";

import { PressableScale } from "./PressableScale";

import { AppText } from "./AppText";

export interface ChipProps {
	label: string;
	selected?: boolean;
	onPress: () => void;
}

/** Small selectable pill. The pill is 32pt tall inside a 44pt touch target. */
export const Chip = ({ label, selected, onPress }: ChipProps) => {
	return (
		<PressableScale
			accessibilityRole="button"
			accessibilityState={{ selected }}
			onPress={onPress}
			className="min-h-11 justify-center active:opacity-70"
		>
			<View
				className={cn(
					"min-h-8 items-center justify-center overflow-hidden rounded-[16px] px-3.5",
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
			</View>
		</PressableScale>
	);
};

export interface ChipGroupProps<T> {
	options: readonly { value: T; label: string }[];
	value: T;
	onChange: (value: T) => void;
	className?: string;
}

/** Single-select row of chips. Scrolls sideways when the labels outgrow the screen. */
export const ChipGroup = <T,>({
	options,
	value,
	onChange,
	className,
}: ChipGroupProps<T>) => {
	return (
		<ScrollView
			horizontal
			showsHorizontalScrollIndicator={false}
			className={cn("grow-0", className)}
			contentContainerClassName="gap-2"
		>
			{options.map((option) => (
				<Chip
					key={String(option.value)}
					label={option.label}
					selected={option.value === value}
					onPress={() => onChange(option.value)}
				/>
			))}
		</ScrollView>
	);
};
