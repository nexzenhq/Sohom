import * as ImagePicker from "expo-image-picker";
import { type Href, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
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
import { TextField } from "@/components/ui/TextField";
import { RADIUS_OPTIONS_KM, useListings } from "@/hooks/useListings";
import { LANGUAGE_OPTIONS, useStrings } from "@/i18n";
import { roleKey } from "@/lib/design-tokens";
import { useNoticeStore } from "@/stores/notice-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import {
	selectAccountType,
	selectAvatarUri,
	selectUsername,
	useSessionStore,
} from "@/stores/session-store";
import type { AccountType, Language, ThemePreference } from "@/types/food";

const ProfileScreen = () => {
	const router = useRouter();
	const t = useStrings();
	const session = useSessionStore((s) => s.session);
	const isAuthenticated = session !== null;
	const username = useSessionStore(selectUsername);
	const accountType = useSessionStore(selectAccountType);
	const avatarUri = useSessionStore(selectAvatarUri);
	const role = useSessionStore((s) => s.role);
	const logout = useSessionStore((s) => s.logout);
	const uploadAvatar = useSessionStore((s) => s.uploadAvatar);
	const removeAvatar = useSessionStore((s) => s.removeAvatar);
	const updateContact = useSessionStore((s) => s.updateContact);
	const updateAccountType = useSessionStore((s) => s.updateAccountType);
	const notificationsEnabled = usePreferencesStore((s) => s.notificationsEnabled);
	const devPerfMonitorEnabled = usePreferencesStore((s) => s.devPerfMonitorEnabled);
	const language = usePreferencesStore((s) => s.language);
	const theme = usePreferencesStore((s) => s.theme);
	const updatePreferences = usePreferencesStore((s) => s.updatePreferences);
	const showNotice = useNoticeStore((s) => s.showNotice);

	const [emailDraft, setEmailDraft] = useState(session?.email ?? "");
	const [phoneDraft, setPhoneDraft] = useState(session?.phone ?? "");
	const [savingContact, setSavingContact] = useState(false);
	const [contactError, setContactError] = useState<string | null>(null);
	const [photoBusy, setPhotoBusy] = useState(false);

	const { stats, radiusKm, setRadiusKm, refresh } = useListings();

	const accountTypeOptions: readonly { value: AccountType; label: string }[] = [
		{ value: "general", label: t.accountType.general },
		{ value: "host", label: t.accountType.host },
	];
	const themeOptions: readonly { value: ThemePreference; label: string }[] = [
		{ value: "system", label: t.theme.system },
		{ value: "light", label: t.theme.light },
		{ value: "dark", label: t.theme.dark },
	];
	const radiusChips = RADIUS_OPTIONS_KM.map((km) => ({ value: km, label: t.km(km) }));

	useFocusEffect(
		useCallback(() => {
			refresh();
		}, [refresh]),
	);

	const handlePickPhoto = async () => {
		if (photoBusy) return;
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
			setPhotoBusy(true);
			try {
				const ok = await uploadAvatar(result.assets[0].uri);
				showNotice(
					ok ? "success" : "error",
					ok ? t.notice.photoUpdated : t.notice.actionFailed,
				);
			} finally {
				setPhotoBusy(false);
			}
		}
	};

	const handleRemovePhoto = async () => {
		if (photoBusy) return;
		setPhotoBusy(true);
		try {
			const ok = await removeAvatar();
			showNotice(
				ok ? "info" : "error",
				ok ? t.notice.photoRemoved : t.notice.actionFailed,
			);
		} finally {
			setPhotoBusy(false);
		}
	};

	const handleSaveContact = async () => {
		if (savingContact) return;
		setSavingContact(true);
		setContactError(null);
		try {
			const res = await updateContact({ email: emailDraft, phone: phoneDraft });
			if (!res.ok) {
				setContactError(t.auth.errors[res.error]);
				return;
			}
			showNotice("success", t.notice.contactSaved);
		} finally {
			setSavingContact(false);
		}
	};

	const handleAccountType = async (next: AccountType) => {
		if (next === accountType) return;
		const ok = await updateAccountType(next);
		if (!ok) {
			showNotice("error", t.notice.actionFailed);
			return;
		}
		const label = next === "host" ? t.accountType.host : t.accountType.general;
		showNotice("info", t.accountType.switched(label));
	};

	const handleLanguage = (next: Language) => updatePreferences({ language: next });

	const handleTheme = (next: ThemePreference) => updatePreferences({ theme: next });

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
				<Card className="mt-4 gap-4">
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

				<Card className="gap-5">
					<AppText variant="headline">{t.profile.preferences}</AppText>
					<View className="gap-2.5">
						<AppText variant="label" tone="muted">
							{t.theme.title}
						</AppText>
						<SegmentedControl
							options={themeOptions}
							value={theme}
							onChange={handleTheme}
						/>
					</View>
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
				</Card>
			</Screen>
		);
	}

	return (
		<Screen role={roleKey(role)}>
			{header}

			<View className="items-center gap-3 pt-3 pb-2">
				<Pressable
					accessibilityRole="button"
					accessibilityLabel={avatarUri ? t.profile.changePhoto : t.profile.addPhoto}
					disabled={photoBusy}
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
						loading={photoBusy}
						label={t.profile.removePhoto}
						onPress={handleRemovePhoto}
					/>
				) : null}
			</View>

			<Card>
				<StatRow
					stats={
						role === "serving"
							? [
									{ label: t.profile.mealsShared, value: t.num(stats.mealsShared) },
									{ label: t.profile.liveNow, value: t.num(stats.activeBroadcasts) },
								]
							: [{ label: t.profile.claimed, value: t.num(stats.servingsClaimed) }]
					}
				/>
			</Card>

			<Card className="gap-4">
				<AppText variant="headline">{t.profile.contactInfo}</AppText>
				<AppText variant="caption" tone="muted">
					{t.profile.contactHint}
				</AppText>

				<TextField
					label={t.auth.email}
					icon="mail-outline"
					value={emailDraft}
					onChangeText={(text) => {
						setEmailDraft(text);
						if (contactError) setContactError(null);
					}}
					placeholder={t.auth.emailPlaceholder}
					keyboardType="email-address"
					autoCapitalize="none"
					autoCorrect={false}
					editable={!savingContact}
				/>

				<TextField
					label={t.auth.phone}
					icon="call-outline"
					value={phoneDraft}
					onChangeText={(text) => {
						setPhoneDraft(text);
						if (contactError) setContactError(null);
					}}
					placeholder={t.auth.phonePlaceholder}
					keyboardType="phone-pad"
					autoCapitalize="none"
					autoCorrect={false}
					editable={!savingContact}
				/>

				{contactError ? (
					<AppText variant="caption" tone="danger">
						{contactError}
					</AppText>
				) : null}

				<Button
					fullWidth
					icon="save-outline"
					label={t.profile.saveContact}
					loading={savingContact}
					onPress={handleSaveContact}
				/>
			</Card>

			<Card className="gap-5">
				<AppText variant="headline">{t.profile.preferences}</AppText>

				<View className="gap-2.5">
					<AppText variant="label" tone="muted">
						{t.theme.title}
					</AppText>
					<SegmentedControl options={themeOptions} value={theme} onChange={handleTheme} />
				</View>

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
						{t.accountType.label}
					</AppText>
					<SegmentedControl
						options={accountTypeOptions}
						value={accountType}
						onChange={handleAccountType}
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
