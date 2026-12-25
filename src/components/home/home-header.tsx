import { type Href, useRouter } from "expo-router";
import { Pressable, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Avatar } from "@/components/ui/Avatar";
import { IconButton } from "@/components/ui/IconButton";
import { Image } from "@/components/ui/styled";
import { useStrings } from "@/i18n";

interface HomeHeaderProps {
	isAuthenticated: boolean;
	avatarUri: string | null;
}

/** Brand mark on the left; profile avatar (signed in) and menu on the right. */
export const HomeHeader = ({ isAuthenticated, avatarUri }: HomeHeaderProps) => {
	const router = useRouter();
	const t = useStrings();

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
