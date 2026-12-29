import { useCameraPermissions } from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import { type Href, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Linking, PermissionsAndroid, Platform, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { BrandMark } from "@/components/ui/BrandMark";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Screen } from "@/components/ui/Screen";
import { Icon, type IconName } from "@/components/ui/styled";
import { useStrings } from "@/i18n";
import { cn } from "@/lib/cn";
import { useLocationStore } from "@/stores/location-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { selectUsername, useSessionStore } from "@/stores/session-store";

type PermissionState = "prompt" | "granted" | "blocked";

const isAndroid13Plus = () => Platform.OS === "android" && Number(Platform.Version) >= 33;

const resolveExpoPermission = (
	perm: { granted: boolean; canAskAgain: boolean } | null | undefined,
): PermissionState => {
	if (!perm) return "prompt";
	if (perm.granted) return "granted";
	return perm.canAskAgain ? "prompt" : "blocked";
};

interface PermissionRowProps {
	icon: IconName;
	title: string;
	description: string;
	state: PermissionState;
	loading?: boolean;
	onAllow: () => void;
	allowLabel: string;
	allowedLabel: string;
	settingsLabel: string;
	bordered?: boolean;
}

const PermissionRow = ({
	icon,
	title,
	description,
	state,
	loading,
	onAllow,
	allowLabel,
	allowedLabel,
	settingsLabel,
	bordered,
}: PermissionRowProps) => {
	const granted = state === "granted";
	const blocked = state === "blocked";

	return (
		<View
			className={cn(
				"flex-row items-center gap-3 py-3",
				bordered && "border-t border-border",
			)}
		>
			<View
				className={cn(
					"size-10 items-center justify-center overflow-hidden rounded-[20px]",
					granted ? "bg-success/15" : "bg-well",
				)}
			>
				<Icon
					name={granted ? "checkmark" : icon}
					size={18}
					colorClassName={granted ? "accent-success" : "accent-accent"}
				/>
			</View>

			<View className="flex-1 gap-0.5">
				<AppText variant="callout" className="font-sans-semibold">
					{title}
				</AppText>
				<AppText variant="caption" tone="muted">
					{description}
				</AppText>
			</View>

			{granted ? (
				<Badge label={allowedLabel} tone="success" dot />
			) : (
				<Button
					size="compact"
					tone={blocked ? "secondary" : "primary"}
					label={blocked ? settingsLabel : allowLabel}
					loading={loading}
					onPress={blocked ? () => void Linking.openSettings() : onAllow}
				/>
			)}
		</View>
	);
};

/**
 * Post-signup step 1: welcomes the new user and triggers real native OS permission prompts
 * for notifications, location, camera, and photos.
 */
const SetupPermissionsScreen = () => {
	const router = useRouter();
	const t = useStrings();
	const username = useSessionStore(selectUsername);
	const updatePreferences = usePreferencesStore((s) => s.updatePreferences);
	const retryLocation = useLocationStore((s) => s.retry);

	const [locationPerm, requestLocationPerm] = Location.useForegroundPermissions();
	const [cameraPerm, requestCameraPerm] = useCameraPermissions();
	const [photosPerm, requestPhotosPerm] = ImagePicker.useMediaLibraryPermissions();

	const [notifState, setNotifState] = useState<PermissionState>("prompt");
	const [busyKey, setBusyKey] = useState<string | null>(null);

	// oxlint-disable-next-line sohom/no-unreasoned-state-sync -- reads native OS notification permission status once on mount
	useEffect(() => {
		let mounted = true;
		const checkNotif = async () => {
			if (isAndroid13Plus()) {
				const granted = await PermissionsAndroid.check(
					PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
				);
				if (mounted && granted) setNotifState("granted");
				return;
			}
			if (Platform.OS === "web" && "Notification" in globalThis) {
				const perm = globalThis.Notification.permission;
				if (mounted) {
					setNotifState(
						perm === "granted" ? "granted" : perm === "denied" ? "blocked" : "prompt",
					);
				}
			}
		};
		void checkNotif();
		return () => {
			mounted = false;
		};
	}, []);

	const handleAllowNotifications = async () => {
		setBusyKey("notifications");
		try {
			if (isAndroid13Plus()) {
				const result = await PermissionsAndroid.request(
					PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
				);
				if (result === PermissionsAndroid.RESULTS.GRANTED) {
					setNotifState("granted");
					updatePreferences({ notificationsEnabled: true });
				} else if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
					setNotifState("blocked");
				}
				return;
			}
			if (Platform.OS === "web" && "Notification" in globalThis) {
				const result = await globalThis.Notification.requestPermission();
				setNotifState(
					result === "granted" ? "granted" : result === "denied" ? "blocked" : "prompt",
				);
				if (result === "granted") updatePreferences({ notificationsEnabled: true });
				return;
			}
			updatePreferences({ notificationsEnabled: true });
			setNotifState("granted");
		} finally {
			setBusyKey(null);
		}
	};

	const handleAllowLocation = async () => {
		setBusyKey("location");
		try {
			const res = await requestLocationPerm();
			if (res.granted) {
				void retryLocation();
			}
		} finally {
			setBusyKey(null);
		}
	};

	const handleAllowCamera = async () => {
		setBusyKey("camera");
		try {
			await requestCameraPerm();
		} finally {
			setBusyKey(null);
		}
	};

	const handleAllowPhotos = async () => {
		setBusyKey("photos");
		try {
			await requestPhotosPerm();
		} finally {
			setBusyKey(null);
		}
	};

	return (
		<Screen role="none">
			<View className="flex-row items-center gap-2 pt-2">
				<View className="h-1.5 flex-1 rounded-full bg-accent" />
				<View className="h-1.5 flex-1 rounded-full bg-raised" />
			</View>
			<AppText variant="label" tone="muted">
				{t.setup.stepOf(1, 2)}
			</AppText>

			<View className="items-start gap-3 pt-2 pb-1">
				<BrandMark size="large" />
				<View className="gap-1.5">
					<AppText variant="display">
						{username ? `${t.home.hello} ` : null}
						{username ? (
							<AppText variant="display" tone="accent">
								{username}
							</AppText>
						) : null}
						{username ? "\n" : null}
						{t.setup.permissionsTitle}
					</AppText>
					<AppText variant="callout" tone="muted">
						{t.setup.permissionsSubtitle}
					</AppText>
				</View>
			</View>

			<Card className="px-4 py-1">
				<PermissionRow
					icon="notifications-outline"
					title={t.setup.notificationsTitle}
					description={t.setup.notificationsDesc}
					state={notifState}
					loading={busyKey === "notifications"}
					onAllow={handleAllowNotifications}
					allowLabel={t.setup.allow}
					allowedLabel={t.setup.allowed}
					settingsLabel={t.setup.openSettings}
				/>
				<PermissionRow
					bordered
					icon="location-outline"
					title={t.setup.locationTitle}
					description={t.setup.locationDesc}
					state={resolveExpoPermission(locationPerm)}
					loading={busyKey === "location"}
					onAllow={handleAllowLocation}
					allowLabel={t.setup.allow}
					allowedLabel={t.setup.allowed}
					settingsLabel={t.setup.openSettings}
				/>
				<PermissionRow
					bordered
					icon="camera-outline"
					title={t.setup.cameraTitle}
					description={t.setup.cameraDesc}
					state={resolveExpoPermission(cameraPerm)}
					loading={busyKey === "camera"}
					onAllow={handleAllowCamera}
					allowLabel={t.setup.allow}
					allowedLabel={t.setup.allowed}
					settingsLabel={t.setup.openSettings}
				/>
				<PermissionRow
					bordered
					icon="images-outline"
					title={t.setup.photosTitle}
					description={t.setup.photosDesc}
					state={resolveExpoPermission(photosPerm)}
					loading={busyKey === "photos"}
					onAllow={handleAllowPhotos}
					allowLabel={t.setup.allow}
					allowedLabel={t.setup.allowed}
					settingsLabel={t.setup.openSettings}
				/>
			</Card>

			<View className="pt-2">
				<Button
					fullWidth
					tone="primary"
					icon="arrow-forward"
					label={t.setup.continue}
					onPress={() => router.push("/setup-preferences" as Href)}
				/>
			</View>
		</Screen>
	);
};

export default SetupPermissionsScreen;
