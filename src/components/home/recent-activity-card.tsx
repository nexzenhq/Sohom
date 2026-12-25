import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { Icon } from "@/components/ui/styled";
import { useStrings } from "@/i18n";
import type { ActivityEntry } from "@/types/food";

const formatTime = (timestamp: number) =>
	new Date(timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

/** Feed of the latest broadcast / claim actions. */
export const RecentActivityCard = ({ entries }: { entries: ActivityEntry[] }) => {
	const t = useStrings();

	return (
		<Card className="gap-2.5 p-4">
			<AppText variant="headline">{t.activity.title}</AppText>
			{entries.length === 0 ? (
				<AppText variant="caption" tone="muted">
					{t.activity.empty}
				</AppText>
			) : (
				<View className="gap-2">
					{entries.map((entry) => (
						<View key={entry.id} className="flex-row items-center gap-2.5">
							<Icon name="ellipse" size={8} colorClassName="accent-accent" />
							<AppText variant="callout" className="flex-1" numberOfLines={1}>
								{t.activity.entry[entry.type](entry.title ?? t.activity.fallbackTitle)}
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
