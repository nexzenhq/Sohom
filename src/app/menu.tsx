import Constants from "expo-constants";
import { type Href, useRouter } from "expo-router";
import { Linking, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppText } from "@/components/ui/AppText";
import { IconButton } from "@/components/ui/IconButton";
import { ListRow, SwitchRow } from "@/components/ui/ListRow";
import { RoleScope } from "@/components/ui/Screen";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { IconName } from "@/components/ui/styled";
import { Image } from "@/components/ui/styled";
import { useDial } from "@/hooks/useDial";
import { LANGUAGE_OPTIONS, useStrings } from "@/i18n";
import { SOHOM_CONTACT } from "@/lib/help-contacts";
import { isRemoteApiEnabled } from "@/services/api";
import { usePreferencesStore } from "@/stores/preferences-store";
import {
	selectAdminActive,
	selectIsAdmin,
	useSessionStore,
} from "@/stores/session-store";

/**
 * Side menu that slides in from the right over the current screen (a transparent modal).
 * Tap the dimmed area, the close button or back to dismiss.
 */
const MenuScreen = () => {
	const router = useRouter();
	const insets = useSafeAreaInsets();
	const t = useStrings();
	const dial = useDial();
	const isAuthenticated = useSessionStore((s) => s.session !== null);
	const isAdmin = useSessionStore(selectIsAdmin);
	const adminActive = useSessionStore(selectAdminActive);
	const setAdminModeEnabled = useSessionStore((s) => s.setAdminModeEnabled);
	const logout = useSessionStore((s) => s.logout);
	const language = usePreferencesStore((s) => s.language);
	const updatePreferences = usePreferencesStore((s) => s.updatePreferences);

	// Replace the menu itself, so back from the next screen returns to where you were.
	const go = (href: Href) => router.replace(href);

	const handleReport = () =>
		Linking.openURL(
			`mailto:${SOHOM_CONTACT.email}?subject=${encodeURIComponent(t.menu.reportSubject)}`,
		).catch(() => dial(null));

	const handleSignOut = () => {
		logout();
		router.back();
	};

	const items: { icon: IconName; label: string; onPress: () => void; show?: boolean }[] =
		[
			{ icon: "home-outline", label: t.menu.home, onPress: () => router.back() },
			{
				icon: "person-circle-outline",
				label: t.menu.profile,
				onPress: () => go("/profile"),
			},
			{
				icon: "shield-checkmark-outline",
				label: t.menu.safety,
				onPress: () => go("/safety" as Href),
			},
			{
				icon: "headset-outline",
				label: t.menu.support,
				onPress: () => dial(SOHOM_CONTACT.supportPhone),
			},
			{
				icon: "call-outline",
				label: t.menu.contacts,
				onPress: () => go("/contacts" as Href),
			},
			{
				icon: "chatbubbles-outline",
				label: t.menu.community,
				onPress: () => go("/community" as Href),
			},
			{
				icon: "people-outline",
				label: t.menu.volunteer,
				onPress: () => go("/volunteer" as Href),
			},
			{ icon: "flag-outline", label: t.menu.report, onPress: handleReport },
			{
				icon: "mail-outline",
				label: t.menu.contactUs,
				onPress: () =>
					Linking.openURL(`mailto:${SOHOM_CONTACT.email}`).catch(() => dial(null)),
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
					className="w-[82%] max-w-[360px] bg-card"
					style={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }}
				>
					<View className="flex-row items-center gap-3 px-5 pb-3">
						<Image
							className="size-8"
							source={require("@/assets/images/splash-icon.png")}
							accessible={false}
						/>
						<AppText variant="headline" tone="accent" className="flex-1">
							{t.menu.title}
						</AppText>
						<IconButton
							icon="close"
							accessibilityLabel={t.common.close}
							onPress={() => router.back()}
						/>
					</View>

					<View className="px-5 pb-2">
						<SegmentedControl
							options={LANGUAGE_OPTIONS}
							value={language}
							onChange={(next) => updatePreferences({ language: next })}
						/>
					</View>

					<ScrollView contentContainerClassName="px-5">
						{isAdmin && isRemoteApiEnabled ? (
							<View className="my-2 gap-1 rounded-2xl border border-border bg-well px-3.5 py-2.5">
								<AppText variant="label" tone="accent">
									{t.admin.section}
								</AppText>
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

						{items
							.filter((item) => item.show !== false)
							.map((item) => (
								<ListRow
									key={item.icon}
									icon={item.icon}
									title={item.label}
									onPress={item.onPress}
								/>
							))}
					</ScrollView>

					<View className="gap-1 border-t border-border px-5 pt-4">
						<AppText variant="caption" tone="muted">
							{t.menu.about}
						</AppText>
						<AppText variant="caption" tone="subtle">
							{SOHOM_CONTACT.email} ·{" "}
							{t.menu.version(Constants.expoConfig?.version ?? "1.0.0")}
						</AppText>
					</View>
				</View>
			</View>
		</RoleScope>
	);
};

export default MenuScreen;
