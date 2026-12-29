import {
	type BarcodeScanningResult,
	CameraView,
	useCameraPermissions,
} from "expo-camera";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import { Screen } from "@/components/ui/Screen";
import { TextField } from "@/components/ui/TextField";
import { useListings } from "@/hooks/useListings";
import { useStrings } from "@/i18n";
import { decodePickupQr } from "@/lib/pickup-code";
import { useNoticeStore } from "@/stores/notice-store";
import type { FoodListing } from "@/types/food";

/**
 * Server confirms a handoff: scan the claimer's QR or type their PIN.
 * Pickups are listed by number only, never by name, so nobody is exposed.
 */
const HandoffScreen = () => {
	const { id } = useLocalSearchParams<{ id: string }>();
	const router = useRouter();
	const t = useStrings();
	const showNotice = useNoticeStore((s) => s.showNotice);
	const { currentBroadcast, confirmPickup, pending } = useListings();
	const [permission, requestPermission] = useCameraPermissions();
	const [pin, setPin] = useState("");
	const [scanning, setScanning] = useState(false);
	// The camera reports the same code many times a second; handle one scan at a time.
	const scanLock = useRef(false);

	const listing = currentBroadcast?.id === id ? currentBroadcast : null;

	/** Checks people in, then leaves once nobody is left to wait for. */
	const checkIn = (meal: FoodListing, pins: string[]) => {
		// The server hides PINs from the host, so this can only count.
		const waiting = meal.claims.filter((claim) => claim.pickedUpAt === null).length;
		confirmPickup(meal.id, pins, () => {
			setPin("");
			if (waiting <= pins.length) router.back();
		});
	};

	const handleConfirmPin = () => {
		if (!listing || pin.length !== 4) return;
		checkIn(listing, [pin]);
	};

	const handleScanned = ({ data }: BarcodeScanningResult) => {
		if (!listing || scanLock.current) return;
		scanLock.current = true;
		setScanning(false);
		const code = decodePickupQr(data);
		if (!code) showNotice("warning", t.notice.notSohomCode);
		else if (code.listingId !== listing.id) showNotice("warning", t.notice.wrongMeal);
		else checkIn(listing, code.pins);
	};

	const handleStartScan = async () => {
		if (!permission?.granted) {
			const result = await requestPermission();
			if (!result.granted) return;
		}
		scanLock.current = false;
		setScanning(true);
	};

	return (
		<Screen role="serving">
			<View className="min-h-11 flex-row items-center gap-3">
				<IconButton
					icon="chevron-back"
					accessibilityLabel={t.common.goBack}
					variant="card"
					onPress={() => router.back()}
				/>
				<AppText variant="headline" className="flex-1">
					{t.handoff.title}
				</AppText>
			</View>

			{!listing ? (
				<Card>
					<AppText variant="callout" tone="muted">
						{t.form.notFound}
					</AppText>
				</Card>
			) : (
				<>
					<Card className="gap-4">
						<AppText variant="headline">{listing.title}</AppText>
						{scanning ? (
							<View className="h-72 overflow-hidden rounded-3xl bg-well">
								<CameraView
									style={{ flex: 1 }}
									facing="back"
									barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
									onBarcodeScanned={handleScanned}
								/>
							</View>
						) : null}

						<Button
							fullWidth
							tone={scanning ? "secondary" : "primary"}
							icon={scanning ? "close" : "qr-code-outline"}
							label={scanning ? t.handoff.stopScan : t.handoff.scan}
							onPress={scanning ? () => setScanning(false) : handleStartScan}
						/>
						{permission && !permission.granted && !permission.canAskAgain ? (
							<AppText variant="caption" tone="muted">
								{t.handoff.cameraNeeded}
							</AppText>
						) : null}

						<TextField
							label={t.handoff.enterPin}
							icon="keypad-outline"
							value={pin}
							onChangeText={(text) => setPin(text.replace(/\D/g, "").slice(0, 4))}
							keyboardType="number-pad"
							maxLength={4}
							returnKeyType="done"
							onSubmitEditing={handleConfirmPin}
						/>
						<Button
							fullWidth
							icon="checkmark"
							label={t.handoff.check}
							loading={pending.pickup}
							disabled={pin.length !== 4}
							onPress={handleConfirmPin}
						/>
					</Card>

					<Card className="gap-2">
						{listing.claims.length === 0 ? (
							<AppText variant="callout" tone="muted">
								{t.handoff.none}
							</AppText>
						) : (
							listing.claims.map((claim, index) => (
								<View
									key={claim.id}
									className="min-h-11 flex-row items-center justify-between"
								>
									<AppText variant="callout">{t.handoff.pickupN(index + 1)}</AppText>
									<Badge
										label={claim.pickedUpAt ? t.handoff.pickedUp : t.handoff.notYet}
										tone={claim.pickedUpAt ? "success" : "warning"}
										dot
									/>
								</View>
							))
						)}
					</Card>
				</>
			)}
		</Screen>
	);
};

export default HandoffScreen;
