import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/styled";
import { useStrings } from "@/i18n";
import { usePreferencesStore } from "@/stores/preferences-store";

interface HomeHeaderProps {
	isAuthenticated: boolean;
	avatarUri: string | null;
}

/** Brand mark on the left; language switch and (when signed in) profile avatar on the right. */
export const HomeHeader = ({ isAuthenticated, avatarUri }: HomeHeaderProps) => {
	const router = useRouter();
	const t = useStrings();
	const language = usePreferencesStore((s) => s.language);
	const updatePreferences = usePreferencesStore((s) => s.updatePreferences);

	const handleToggleLanguage = () =>
		updatePreferences({ language: language === "en" ? "bn" : "en" });

	return (
		<View className="min-h-11 flex-row items-center justify-between">
			<View className="flex-row items-center gap-2">
				<Icon name="restaurant" size={22} colorClassName="accent-foreground" />
				<AppText variant="headline">Food Service</AppText>
			</View>
			<View className="flex-row items-center gap-2">
				<Button
					size="compact"
					tone="ghost"
					icon="language-outline"
					label={t.language.switchTo}
					accessibilityHint={t.language.switchHint}
					onPress={handleToggleLanguage}
				/>
				{isAuthenticated ? (
					<Pressable
						accessibilityRole="button"
						accessibilityLabel={t.welcome.openProfile}
						onPress={() => router.push("/profile")}
						hitSlop={6}
						className="active:opacity-70"
					>
						<Avatar uri={avatarUri} />
					</Pressable>
				) : null}
			</View>
		</View>
	);
};
