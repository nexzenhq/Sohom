import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Avatar } from "@/components/ui/Avatar";
import { Icon } from "@/components/ui/styled";

interface HomeHeaderProps {
	isAuthenticated: boolean;
	avatarUri: string | null;
}

/** Brand mark on the left, profile avatar on the right when signed in. */
export const HomeHeader = ({ isAuthenticated, avatarUri }: HomeHeaderProps) => {
	const router = useRouter();

	return (
		<View className="min-h-11 flex-row items-center justify-between">
			<View className="flex-row items-center gap-2">
				<Icon name="restaurant" size={22} colorClassName="accent-foreground" />
				<AppText variant="headline">Food Service</AppText>
			</View>
			{isAuthenticated ? (
				<Pressable
					accessibilityRole="button"
					accessibilityLabel="Open profile"
					onPress={() => router.push("/profile")}
					hitSlop={6}
					className="active:opacity-70"
				>
					<Avatar uri={avatarUri} />
				</Pressable>
			) : null}
		</View>
	);
};
