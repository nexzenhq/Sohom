import { type Href, useRouter } from "expo-router";
import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Icon, type IconName, Image } from "@/components/ui/styled";
import { LANGUAGE_OPTIONS, useStrings } from "@/i18n";
import { usePreferencesStore } from "@/stores/preferences-store";

/**
 * First-run intro: what Sohom does, how privacy works and why it needs location.
 * Location is only requested after "Get started" (see `_layout`), so the system
 * prompt never appears before the user knows why.
 */
const WelcomeScreen = () => {
	const router = useRouter();
	const t = useStrings();
	const language = usePreferencesStore((s) => s.language);
	const updatePreferences = usePreferencesStore((s) => s.updatePreferences);

	const points: { icon: IconName; text: string }[] = [
		{ icon: "search-outline", text: t.onboarding.find },
		{ icon: "restaurant-outline", text: t.onboarding.share },
		{ icon: "eye-off-outline", text: t.onboarding.privacy },
		{ icon: "location-outline", text: t.onboarding.location },
	];

	const handleStart = () => {
		updatePreferences({ hasOnboarded: true });
		router.replace("/" as Href);
	};

	return (
		<Screen role="none">
			<SegmentedControl
				options={LANGUAGE_OPTIONS}
				value={language}
				onChange={(next) => updatePreferences({ language: next })}
			/>

			<View className="items-start gap-4 pt-6 pb-2">
				<Image
					className="size-16"
					source={require("@/assets/images/splash-icon.png")}
					accessible={false}
				/>
				<AppText variant="display">{t.onboarding.title}</AppText>
			</View>

			<Card className="gap-4">
				{points.map((point) => (
					<View key={point.icon} className="flex-row items-start gap-3">
						<View className="size-10 items-center justify-center rounded-full bg-well">
							<Icon name={point.icon} size={18} colorClassName="accent-accent" />
						</View>
						<AppText variant="callout" className="flex-1 pt-2">
							{point.text}
						</AppText>
					</View>
				))}
			</Card>

			<Button
				fullWidth
				tone="primary"
				icon="arrow-forward"
				label={t.onboarding.start}
				onPress={handleStart}
			/>
		</Screen>
	);
};

export default WelcomeScreen;
