import * as ImagePicker from "expo-image-picker";
import { type Href, useFocusEffect, useRouter } from "expo-router";
import { useCallback } from "react";
import { Pressable, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Avatar } from "@/components/ui/Avatar";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { IconButton } from "@/components/ui/IconButton";
import { SwitchRow } from "@/components/ui/ListRow";
import { Screen } from "@/components/ui/Screen";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatRow } from "@/components/ui/StatRow";
import { Icon } from "@/components/ui/styled";
import { RADIUS_OPTIONS_KM, useListings } from "@/hooks/useListings";
import { ROLE_THEMES, roleKey } from "@/lib/design-tokens";
import { useNoticeStore } from "@/stores/notice-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { selectAvatarUri, selectUsername, useSessionStore } from "@/stores/session-store";
import type { FoodRole } from "@/types/food";

const DEFAULT_ROLE_OPTIONS = [
	{ value: "none", label: "Ask me" },
	{ value: "looking", label: "Looking" },
	{ value: "serving", label: "Serving" },
] as const;

const RADIUS_CHIPS = RADIUS_OPTIONS_KM.map((km) => ({ value: km, label: `${km} km` }));

const ProfileScreen = () => {
	const router = useRouter();
	const isAuthenticated = useSessionStore((s) => s.session !== null);
	const username = useSessionStore(selectUsername);
	const avatarUri = useSessionStore(selectAvatarUri);
	const role = useSessionStore((s) => s.role);
	const logout = useSessionStore((s) => s.logout);
	const setAvatarUri = useSessionStore((s) => s.setAvatarUri);
	const defaultRole = usePreferencesStore((s) => s.defaultRole);
	const notificationsEnabled = usePreferencesStore((s) => s.notificationsEnabled);
	const devPerfMonitorEnabled = usePreferencesStore((s) => s.devPerfMonitorEnabled);
	const updatePreferences = usePreferencesStore((s) => s.updatePreferences);
	const showNotice = useNoticeStore((s) => s.showNotice);

	const { stats, isBusy, radiusKm, setRadiusKm, refresh, resetDemoListings } =
		useListings();

	useFocusEffect(
		useCallback(() => {
			refresh();
		}, [refresh]),
	);

	const handlePickPhoto = async () => {
		const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
		if (!perm.granted) {
			showNotice("warning", "Allow photo access to set a profile picture.");
			return;
		}

		const result = await ImagePicker.launchImageLibraryAsync({
			mediaTypes: ["images"],
			allowsEditing: true,
			aspect: [1, 1],
			quality: 0.8,
		});

		if (!result.canceled && result.assets[0]?.uri) {
			setAvatarUri(result.assets[0].uri);
			showNotice("success", "Profile picture updated.");
		}
	};

	const handleRemovePhoto = () => {
		setAvatarUri(null);
		showNotice("info", "Profile picture removed.");
	};

	const handleDefaultRole = (next: (typeof DEFAULT_ROLE_OPTIONS)[number]["value"]) => {
		const nextRole: FoodRole = next === "none" ? null : next;
		updatePreferences({ defaultRole: nextRole });
		showNotice("info", "Default mode saved.");
	};

	const handleSignOut = () => {
		logout();
		router.replace("/" as Href);
	};

	const header = (
		<View className="min-h-11 flex-row items-center gap-3">
			<IconButton
				icon="chevron-back"
				accessibilityLabel="Go back"
				variant="card"
				onPress={() => router.back()}
			/>
			<AppText variant="headline">Profile</AppText>
		</View>
	);

	if (!isAuthenticated) {
		return (
			<Screen role="none">
				{header}
				<Card className="mt-10 gap-4">
					<AppText variant="title">You're signed out</AppText>
					<AppText variant="callout" tone="muted">
						Sign in on the home screen to manage your photo and preferences.
					</AppText>
					<Button
						tone="primary"
						icon="log-in-outline"
						label="Go to sign in"
						onPress={() => router.replace("/" as Href)}
					/>
				</Card>
			</Screen>
		);
	}

	return (
		<Screen role={roleKey(role)}>
			{header}

			<View className="items-center gap-3 pt-6 pb-4">
				<Pressable
					accessibilityRole="button"
					accessibilityLabel={avatarUri ? "Change profile photo" : "Add profile photo"}
					onPress={handlePickPhoto}
					className="active:opacity-80"
				>
					<Avatar uri={avatarUri} size="large" />
					<View className="absolute right-0 bottom-0 size-8 items-center justify-center rounded-full border-2 border-screen bg-accent">
						<Icon name="camera" size={14} colorClassName="accent-accent-foreground" />
					</View>
				</Pressable>
				<AppText variant="title">{username}</AppText>
				<Badge label={ROLE_THEMES[roleKey(role)].label} tone="accent" dot />
				{avatarUri ? (
					<Button
						size="compact"
						tone="ghost"
						label="Remove photo"
						onPress={handleRemovePhoto}
					/>
				) : null}
			</View>

			<Card>
				<StatRow
					stats={[
						{ label: "Meals shared", value: stats.mealsShared },
						{ label: "Claimed", value: stats.servingsClaimed },
						{ label: "Live now", value: stats.activeBroadcasts },
					]}
				/>
			</Card>

			<Card className="gap-5">
				<AppText variant="headline">Preferences</AppText>

				<View className="gap-2.5">
					<AppText variant="label" tone="muted">
						Start in this mode
					</AppText>
					<SegmentedControl
						options={DEFAULT_ROLE_OPTIONS}
						value={defaultRole ?? "none"}
						onChange={handleDefaultRole}
					/>
				</View>

				<View className="gap-2.5">
					<AppText variant="label" tone="muted">
						Search radius
					</AppText>
					<ChipGroup
						options={RADIUS_CHIPS}
						value={radiusKm}
						onChange={(km) => {
							setRadiusKm(km);
							showNotice("info", `Search radius set to ${km} km.`);
						}}
					/>
				</View>

				<SwitchRow
					icon="notifications-outline"
					title="In-app notices"
					subtitle="Short messages after actions"
					value={notificationsEnabled}
					onValueChange={(val) => updatePreferences({ notificationsEnabled: val })}
				/>

				{__DEV__ ? (
					<SwitchRow
						icon="speedometer-outline"
						title="Map perf monitor"
						subtitle="Dev only: shows WebView sync stats"
						value={devPerfMonitorEnabled}
						onValueChange={(val) => updatePreferences({ devPerfMonitorEnabled: val })}
					/>
				) : null}
			</Card>

			<Card className="gap-3">
				<AppText variant="headline">Account</AppText>
				<Button
					fullWidth
					icon="refresh-outline"
					label="Reset demo listings"
					disabled={isBusy}
					onPress={resetDemoListings}
				/>
				<Button
					fullWidth
					tone="danger"
					icon="log-out-outline"
					label="Sign out"
					onPress={handleSignOut}
				/>
			</Card>
		</Screen>
	);
};

export default ProfileScreen;
