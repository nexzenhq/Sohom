import { View } from "react-native";

import { useStrings } from "@/i18n";

import { AppText } from "./AppText";
import { Button } from "./Button";
import { Card } from "./Card";
import { Icon } from "./styled";

/** Shown in place of content that couldn't load, so a dead server never looks like an empty list. */
export const LoadError = ({ onRetry }: { onRetry: () => void }) => {
	const t = useStrings();
	return (
		<Card className="gap-4">
			<View className="flex-row items-center gap-3">
				<Icon name="cloud-offline-outline" size={22} colorClassName="accent-muted" />
				<View className="flex-1 gap-0.5">
					<AppText variant="callout" className="font-sans-semibold">
						{t.error.offlineTitle}
					</AppText>
					<AppText variant="caption" tone="muted">
						{t.error.offlineHint}
					</AppText>
				</View>
			</View>
			<Button
				size="compact"
				icon="refresh-outline"
				label={t.error.retry}
				onPress={onRetry}
			/>
		</Card>
	);
};
