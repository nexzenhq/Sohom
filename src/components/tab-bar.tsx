import type { BottomTabBarProps } from "expo-router/js-tabs";
import { View } from "react-native";

import { PressableScale } from "@/components/ui/PressableScale";
import { RoleScope } from "@/components/ui/Screen";
import { Icon, type IconName } from "@/components/ui/styled";
import { useStrings } from "@/i18n";
import { cn } from "@/lib/cn";
import { roleKey } from "@/lib/design-tokens";
import { useSessionStore } from "@/stores/session-store";

type TabName = "index" | "explore" | "community";

interface TabMeta {
	activeIcon: IconName;
	inactiveIcon: IconName;
	labelKey: "home" | "explore" | "community";
}

const TAB_META: Record<TabName, TabMeta> = {
	index: { activeIcon: "home", inactiveIcon: "home-outline", labelKey: "home" },
	explore: { activeIcon: "map", inactiveIcon: "map-outline", labelKey: "explore" },
	community: {
		activeIcon: "chatbubbles",
		inactiveIcon: "chatbubbles-outline",
		labelKey: "community",
	},
};

const isTabName = (name: string): name is TabName => name in TAB_META;

/** Floating minimal iOS-style oval bottom tab bar (icons only, accessible labels). */
export const AppTabBar = ({
	state,
	emitter,
	navigateToTab,
	insets,
}: BottomTabBarProps) => {
	const t = useStrings();
	const isAuthenticated = useSessionStore((s) => s.session !== null);
	const role = useSessionStore((s) => s.role);

	return (
		<RoleScope role={isAuthenticated ? roleKey(role) : "none"}>
			<View
				pointerEvents="box-none"
				className="absolute inset-x-0 bottom-0 items-center px-6"
				style={{ paddingBottom: Math.max(insets.bottom, 12) }}
			>
				<View className="h-[60px] flex-row items-center gap-1.5 rounded-[30px] border border-border-strong bg-card px-2 shadow-lg">
					{state.routes.map((route, index) => {
						if (!isTabName(route.name)) return null;
						const meta = TAB_META[route.name];
						const label = t.tabs[meta.labelKey];
						const focused = state.index === index;

						const handlePress = () => {
							const event = emitter.emit({
								type: "tabPress",
								target: route.key,
								canPreventDefault: true,
							});
							if (!focused && !event.defaultPrevented) {
								navigateToTab(route.key);
							}
						};

						return (
							<PressableScale
								key={route.key}
								accessibilityRole="tab"
								accessibilityLabel={label}
								accessibilityState={{ selected: focused }}
								onPress={handlePress}
								className="active:opacity-75"
							>
								<View
									className={cn(
										"h-11 w-16 items-center justify-center overflow-hidden rounded-[22px]",
										focused && "bg-raised",
									)}
								>
									<Icon
										name={focused ? meta.activeIcon : meta.inactiveIcon}
										size={22}
										colorClassName={focused ? "accent-accent" : "accent-muted"}
									/>
								</View>
							</PressableScale>
						);
					})}
				</View>
			</View>
		</RoleScope>
	);
};
