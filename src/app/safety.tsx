import { useRouter } from "expo-router";
import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import { Screen } from "@/components/ui/Screen";
import { Icon } from "@/components/ui/styled";
import { useStrings } from "@/i18n";

/** Static food safety tips, linked from the broadcast form and profile. */
const SafetyScreen = () => {
	const router = useRouter();
	const t = useStrings();

	return (
		<Screen role="none">
			<View className="min-h-11 flex-row items-center gap-3">
				<IconButton
					icon="chevron-back"
					accessibilityLabel={t.common.goBack}
					variant="card"
					onPress={() => router.back()}
				/>
				<AppText variant="headline">{t.safety.title}</AppText>
			</View>

			<Card className="gap-4">
				{t.safety.tips.map((tip) => (
					<View key={tip} className="flex-row gap-3">
						<Icon name="checkmark-circle" size={20} colorClassName="accent-accent" />
						<AppText variant="callout" className="flex-1">
							{tip}
						</AppText>
					</View>
				))}
			</Card>
		</Screen>
	);
};

export default SafetyScreen;
