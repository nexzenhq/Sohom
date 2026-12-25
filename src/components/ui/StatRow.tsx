import { View } from "react-native";

import { AppText } from "./AppText";

export interface Stat {
	label: string;
	value: number | string;
}

/** Row of big numbers with small labels, split by hairlines. */
export const StatRow = ({ stats }: { stats: readonly Stat[] }) => {
	return (
		<View className="flex-row">
			{stats.map((stat, index) => (
				<View
					key={stat.label}
					className={
						index > 0 ? "flex-1 gap-1 border-l border-border pl-4" : "flex-1 gap-1"
					}
				>
					<AppText variant="title">{stat.value}</AppText>
					<AppText variant="caption" tone="muted">
						{stat.label}
					</AppText>
				</View>
			))}
		</View>
	);
};
