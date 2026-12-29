import Constants from "expo-constants";
import { type Href, useRouter } from "expo-router";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/ui/AppText";
import { BrandMark } from "@/components/ui/BrandMark";
import { IconButton } from "@/components/ui/IconButton";
import { ListRow, SwitchRow } from "@/components/ui/ListRow";
import { RoleScope } from "@/components/ui/Screen";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { IconName } from "@/components/ui/styled";
import { LANGUAGE_OPTIONS, useStrings } from "@/i18n";
import { useNoticeStore } from "@/stores/notice-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import {
	selectAdminActive,
	selectIsAdmin,
	useSessionStore,
} from "@/stores/session-store";

interface MenuItem {
	icon: IconName;
	label: string;
	onPress: () => void;
	show?: boolean;
}

/** Bangladesh's national emergency line. */
const EMERGENCY_TEL = "tel:999";

/**
 * Side menu that slides in from the right over the current screen (a transparent modal).
 * Tap the dimmed area, the close button or swipe back to dismiss.
 */
const MenuScreen = () => {
	const router = useRouter();
	const insets = useSafeAreaInsets();
	const t = useStrings();
	const showNotice = useNoticeStore((s) => s.showNotice);
	const isAuthenticated = useSessionStore((s) => s.session !== null);
	const isAdmin = useSessionStore(selectIsAdmin);
	const adminActive = useSessionStore(selectAdminActive);
	const setAdminModeEnabled = useSessionStore((s) => s.setAdminModeEnabled);
	const logout = useSessionStore((s) => s.logout);
	const language = usePreferencesStore((s) => s.language);
	const updatePreferences = usePreferencesStore((s) => s.updatePreferences);

	// Replace the menu itself, so back from the next screen returns to where you were.
	const go = (href: Href) => router.replace(href);

	const handleEmergency = () =>
		Linking.openURL(EMERGENCY_TEL).catch(() =>
			showNotice("error", t.notice.cantOpenDialer),
		);

	const handleSignOut = () => {
		logout();
		router.back();
	};

	const primaryItems: MenuItem[] = [
		{
			icon: "person-circle-outline",
			label: t.menu.profile,
			onPress: () => go("/profile" as Href),
		},
		{
			icon: "people-outline",
			label: t.menu.volunteer,
			onPress: () => go("/volunteer" as Href),
		},
		{
			icon: "shield-checkmark-outline",
			label: t.menu.safety,
			onPress: () => go("/safety" as Href),
		},
	];

	const supportItems: MenuItem[] = [
		{
			icon: "call-outline",
			label: t.menu.emergency,
			onPress: handleEmergency,
		},
		{
			icon: "log-out-outline",
			label: t.menu.signOut,
			onPress: handleSignOut,
			show: isAuthenticated,
		},
	];

	return (
		<RoleScope role="none">
			<View className="flex-1 flex-row">
				<Pressable
					accessibilityRole="button"
					accessibilityLabel={t.common.close}
					onPress={() => router.back()}
					className="flex-1 bg-screen/60"
				/>
				<View
					className="w-[82%] max-w-[360px] rounded-l-[32px] border-l border-border bg-card"
					style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }}
				>
					<View className="flex-row items-center gap-3 px-5 pb-3">
						<BrandMark />
						<AppText variant="headline" tone="accent" className="flex-1">
							{t.common.brand}
						</AppText>
						<IconButton
							icon="close"
							accessibilityLabel={t.common.close}
							onPress={() => router.back()}
						/>
					</View>

					<View className="px-5 pb-3">
						<SegmentedControl
							options={LANGUAGE_OPTIONS}
							value={language}
							onChange={(next) => updatePreferences({ language: next })}
						/>
					</View>

					<ScrollView contentContainerClassName="gap-3 px-5 pb-3">
						{isAdmin ? (
							<View className="gap-1 rounded-2xl border border-border bg-well px-3.5 py-2.5">
								<SwitchRow
									icon="shield-outline"
									title={t.admin.toggleLabel}
									subtitle={t.admin.toggleHint}
									value={adminActive}
									onValueChange={setAdminModeEnabled}
								/>
								{adminActive ? (
									<ListRow
										icon="terminal-outline"
										title={t.admin.openConsole}
										onPress={() => go("/admin" as Href)}
									/>
								) : null}
							</View>
						) : null}

						<View>
							{primaryItems.map((item) => (
								<ListRow
									key={item.icon}
									icon={item.icon}
									title={item.label}
									onPress={item.onPress}
								/>
							))}
						</View>

						<View className="border-t border-border pt-2">
							{supportItems
								.filter((item) => item.show !== false)
								.map((item) => (
									<ListRow
										key={item.icon}
										icon={item.icon}
										title={item.label}
										onPress={item.onPress}
									/>
								))}
						</View>
					</ScrollView>

					<View className="gap-1 border-t border-border px-5 pt-4">
						<AppText variant="caption" tone="muted">
							{t.menu.about}
						</AppText>
						<AppText variant="caption" tone="subtle">
							{t.menu.version(Constants.expoConfig?.version ?? "1.0.0")}
						</AppText>
					</View>
				</View>
			</View>
		</RoleScope>
	);
};

export default MenuScreen;
