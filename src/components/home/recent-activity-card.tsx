import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/styled";
import type { ActivityEntry } from "@/types/food";

const formatTime = (timestamp: number) =>
	new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** Feed of the latest broadcast / claim actions. */
export const RecentActivityCard = ({ entries }: { entries: ActivityEntry[] }) => {
	return (
		<Card className="gap-2.5 p-4">
			<AppText variant="headline">Recent activity</AppText>
			{entries.length === 0 ? (
				<AppText variant="caption" tone="muted">
					Nothing yet. Claim a meal or share one and it shows up here.
				</AppText>
			) : (
				<View className="gap-2">
					{entries.map((entry) => (
						<View key={entry.id} className="flex-row items-center gap-2.5">
							<Icon name="ellipse" size={8} colorClassName="accent-accent" />
							<AppText variant="callout" className="flex-1" numberOfLines={1}>
								{entry.label}
							</AppText>
							<AppText variant="caption" tone="subtle">
								{formatTime(entry.timestamp)}
							</AppText>
						</View>
					))}
				</View>
			)}
		</Card>
	);
};
