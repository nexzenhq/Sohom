import { Pressable, View } from "react-native";

import { cn } from "@/lib/cn";

import { AppText } from "./AppText";

export interface SegmentedControlProps<T extends string> {
	options: readonly { value: T; label: string }[];
	value: T;
	onChange: (value: T) => void;
}

/** Equal-width toggle between a few options (e.g. Sign in / Create account). */
export const SegmentedControl = <T extends string>({
	options,
	value,
	onChange,
}: SegmentedControlProps<T>) => {
	return (
		<View className="flex-row overflow-hidden rounded-[26px] bg-well p-1">
			{options.map((option) => {
				const active = option.value === value;
				return (
					<Pressable
						key={option.value}
						accessibilityRole="tab"
						accessibilityState={{ selected: active }}
						onPress={() => onChange(option.value)}
						className={cn(
							"min-h-11 flex-1 items-center justify-center overflow-hidden rounded-[22px]",
							active && "bg-raised",
						)}
					>
						<AppText
							variant="callout"
							tone={active ? "default" : "muted"}
							className="font-sans-semibold"
						>
							{option.label}
						</AppText>
					</Pressable>
				);
			})}
		</View>
	);
};
