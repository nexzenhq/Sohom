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
import { ListRow, SwitchRow } from "@/components/ui/ListRow";
import { Screen } from "@/components/ui/Screen";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { StatRow } from "@/components/ui/StatRow";
import { Icon } from "@/components/ui/styled";
import { RADIUS_OPTIONS_KM, useListings } from "@/hooks/useListings";
import { LANGUAGE_OPTIONS, useStrings } from "@/i18n";
import { isLive } from "@/services/listings";
import { roleKey } from "@/lib/design-tokens";
import { useNoticeStore } from "@/stores/notice-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { selectAvatarUri, selectUsername, useSessionStore } from "@/stores/session-store";
import type { FoodRole, Language } from "@/types/food";

type DefaultRoleOption = "none" | "looking" | "serving";

const ProfileScreen = () => {
	const router = useRouter();
	const t = useStrings();
	const isAuthenticated = useSessionStore((s) => s.session !== null);
	const username = useSessionStore(selectUsername);
	const avatarUri = useSessionStore(selectAvatarUri);
	const role = useSessionStore((s) => s.role);
	const logout = useSessionStore((s) => s.logout);
	const setAvatarUri = useSessionStore((s) => s.setAvatarUri);
	const defaultRole = usePreferencesStore((s) => s.defaultRole);
	const notificationsEnabled = usePreferencesStore((s) => s.notificationsEnabled);
	const liteMode = usePreferencesStore((s) => s.liteMode);
	const devPerfMonitorEnabled = usePreferencesStore((s) => s.devPerfMonitorEnabled);
	const language = usePreferencesStore((s) => s.language);
	const updatePreferences = usePreferencesStore((s) => s.updatePreferences);
	const showNotice = useNoticeStore((s) => s.showNotice);

	const {
		stats,
		currentBroadcast,
		pending,
		radiusKm,
		setRadiusKm,
		refresh,
		resetDemoListings,
		expireBroadcastNow,
	} = useListings();

	const defaultRoleOptions = [
		{ value: "none", label: t.profile.askMe },
		{ value: "looking", label: t.profile.looking },
		{ value: "serving", label: t.profile.serving },
	] as const;
	const radiusChips = RADIUS_OPTIONS_KM.map((km) => ({ value: km, label: t.km(km) }));

	useFocusEffect(
		useCallback(() => {
			refresh();
		}, [refresh]),
	);

	const handlePickPhoto = async () => {
		const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
		if (!perm.granted) {
			showNotice("warning", t.notice.photoAccess);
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
			showNotice("success", t.notice.photoUpdated);
		}
	};

	const handleRemovePhoto = () => {
		setAvatarUri(null);
		showNotice("info", t.notice.photoRemoved);
	};

	const handleDefaultRole = (next: DefaultRoleOption) => {
		const nextRole: FoodRole = next === "none" ? null : next;
		updatePreferences({ defaultRole: nextRole });
		showNotice("info", t.notice.defaultModeSaved);
	};

	const handleLanguage = (next: Language) => updatePreferences({ language: next });

	const handleSignOut = () => {
		logout();
		router.replace("/" as Href);
	};

	const header = (
		<View className="min-h-11 flex-row items-center gap-3">
			<IconButton
				icon="chevron-back"
				accessibilityLabel={t.common.goBack}
				variant="card"
				onPress={() => router.back()}
			/>
			<AppText variant="headline">{t.profile.title}</AppText>
		</View>
	);

	if (!isAuthenticated) {
		return (
			<Screen role="none">
				{header}
				<Card className="mt-10 gap-4">
					<AppText variant="title">{t.profile.signedOut}</AppText>
					<AppText variant="callout" tone="muted">
						{t.profile.signedOutHint}
					</AppText>
					<Button
						tone="primary"
						icon="log-in-outline"
						label={t.profile.goToSignIn}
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
					accessibilityLabel={avatarUri ? t.profile.changePhoto : t.profile.addPhoto}
					onPress={handlePickPhoto}
					className="active:opacity-80"
				>
					<Avatar uri={avatarUri} size="large" />
					<View className="absolute right-0 bottom-0 size-8 items-center justify-center rounded-full border-2 border-screen bg-accent">
						<Icon name="camera" size={14} colorClassName="accent-accent-foreground" />
					</View>
				</Pressable>
				<AppText variant="title">{username}</AppText>
				<Badge label={t.role[roleKey(role)]} tone="accent" dot />
				{avatarUri ? (
					<Button
						size="compact"
						tone="ghost"
						label={t.profile.removePhoto}
						onPress={handleRemovePhoto}
					/>
				) : null}
			</View>

			<Card>
				<StatRow
					stats={[
						{ label: t.profile.mealsShared, value: t.num(stats.mealsShared) },
						{ label: t.profile.claimed, value: t.num(stats.servingsClaimed) },
						{ label: t.profile.liveNow, value: t.num(stats.activeBroadcasts) },
					]}
				/>
			</Card>

			<Card className="gap-5">
				<AppText variant="headline">{t.profile.preferences}</AppText>

				<View className="gap-2.5">
					<AppText variant="label" tone="muted">
						{t.language.title}
					</AppText>
					<SegmentedControl
						options={LANGUAGE_OPTIONS}
						value={language}
						onChange={handleLanguage}
					/>
				</View>

				<View className="gap-2.5">
					<AppText variant="label" tone="muted">
						{t.profile.startMode}
					</AppText>
					<SegmentedControl
						options={defaultRoleOptions}
						value={defaultRole ?? "none"}
						onChange={handleDefaultRole}
					/>
				</View>

				<View className="gap-2.5">
					<AppText variant="label" tone="muted">
						{t.profile.searchRadius}
					</AppText>
					<ChipGroup
						options={radiusChips}
						value={radiusKm}
						onChange={(km) => {
							setRadiusKm(km);
							showNotice("info", t.notice.radiusSet(km));
						}}
					/>
				</View>

				<SwitchRow
					icon="notifications-outline"
					title={t.profile.notices}
					subtitle={t.profile.noticesHint}
					value={notificationsEnabled}
					onValueChange={(val) => updatePreferences({ notificationsEnabled: val })}
				/>

				<SwitchRow
					icon="leaf-outline"
					title={t.profile.liteMode}
					subtitle={t.profile.liteModeHint}
					value={liteMode}
					onValueChange={(val) => updatePreferences({ liteMode: val })}
				/>

				<ListRow
					icon="shield-checkmark-outline"
					title={t.safety.title}
					onPress={() => router.push("/safety" as Href)}
				/>

				{__DEV__ ? (
					<SwitchRow
						icon="speedometer-outline"
						title={t.profile.perfMonitor}
						subtitle={t.profile.perfMonitorHint}
						value={devPerfMonitorEnabled}
						onValueChange={(val) => updatePreferences({ devPerfMonitorEnabled: val })}
					/>
				) : null}
			</Card>

			<Card className="gap-3">
				<AppText variant="headline">{t.profile.account}</AppText>
				<Button
					fullWidth
					icon="refresh-outline"
					label={t.profile.resetDemo}
					loading={pending.reset}
					onPress={resetDemoListings}
				/>
				{__DEV__ && currentBroadcast && isLive(currentBroadcast) ? (
					<Button
						fullWidth
						icon="hourglass-outline"
						label={t.profile.expireNow}
						loading={pending.expire}
						onPress={() => expireBroadcastNow(currentBroadcast.id)}
					/>
				) : null}
				<Button
					fullWidth
					tone="danger"
					icon="log-out-outline"
					label={t.profile.signOut}
					onPress={handleSignOut}
				/>
			</Card>
		</Screen>
	);
};

export default ProfileScreen;
