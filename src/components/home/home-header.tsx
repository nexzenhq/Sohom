import { type Href, useRouter } from "expo-router";
import { Pressable, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { IconButton } from "@/components/ui/IconButton";
import { Image } from "@/components/ui/styled";
import { useStrings } from "@/i18n";
import { usePreferencesStore } from "@/stores/preferences-store";

interface HomeHeaderProps {
	isAuthenticated: boolean;
	avatarUri: string | null;
}

/** Brand mark on the left; language switch, profile avatar (signed in) and menu on the right. */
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
				{/* Same file as the splash, so the logo costs no extra bundle size. */}
				<Image
					className="size-8"
					source={require("@/assets/images/splash-icon.png")}
					accessible={false}
				/>
				<AppText variant="headline">Sohom</AppText>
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
				<IconButton
					icon="menu"
					accessibilityLabel={t.menu.open}
					variant="card"
					onPress={() => router.push("/menu" as Href)}
				/>
			</View>
		</View>
	);
};
