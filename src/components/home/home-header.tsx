import { type Href, useRouter } from "expo-router";
import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Avatar } from "@/components/ui/Avatar";
import { BrandMark } from "@/components/ui/BrandMark";
import { IconButton } from "@/components/ui/IconButton";
import { PressableScale } from "@/components/ui/PressableScale";
import { Icon } from "@/components/ui/styled";
import { useStrings } from "@/i18n";

interface HomeHeaderProps {
	isAuthenticated: boolean;
	avatarUri: string | null;
}

/** Brand mark on the left; unified profile + menu trigger on the right. */
export const HomeHeader = ({ isAuthenticated, avatarUri }: HomeHeaderProps) => {
	const router = useRouter();
	const t = useStrings();

	const openMenu = () => router.push("/menu" as Href);

	return (
		<View className="min-h-11 flex-row items-center justify-between">
			<View className="flex-row items-center gap-2.5">
				<BrandMark />
				<AppText variant="headline">{t.common.brand}</AppText>
			</View>

			{isAuthenticated ? (
				<PressableScale
					accessibilityRole="button"
					accessibilityLabel={t.menu.open}
					onPress={openMenu}
					className="h-11 flex-row items-center gap-2 rounded-[22px] border border-border bg-card pr-3 pl-1.5 active:opacity-75"
				>
					<Avatar uri={avatarUri} size="xs" />
					<Icon name="menu" size={18} colorClassName="accent-foreground" />
				</PressableScale>
			) : (
				<IconButton
					icon="menu"
					accessibilityLabel={t.menu.open}
					variant="card"
					onPress={openMenu}
				/>
			)}
		</View>
	);
};
