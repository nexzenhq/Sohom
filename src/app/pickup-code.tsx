import { useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";
import QRCode from "react-native-qrcode-svg";

import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import { Screen } from "@/components/ui/Screen";
import { useListings } from "@/hooks/useListings";
import { useStrings } from "@/i18n";
import { COLORS } from "@/lib/design-tokens";
import { waitingPins } from "@/lib/listing-display";
import { encodePickupQr } from "@/lib/pickup-code";
import { selectUsername, useSessionStore } from "@/stores/session-store";

const QR_SIZE = 220;

/**
 * The claimer's pickup code: a QR and the PIN(s) to show the server.
 * Built from claims saved on the phone, so it still opens with no signal.
 */
const PickupCodeScreen = () => {
	const { id } = useLocalSearchParams<{ id: string }>();
	const router = useRouter();
	const t = useStrings();
	const username = useSessionStore(selectUsername);
	const { myClaims } = useListings();

	const listing = myClaims.find((item) => item.id === id);
	const pins = listing ? waitingPins(listing, username) : [];

	return (
		<Screen role="looking">
			<View className="min-h-11 flex-row items-center gap-3">
				<IconButton
					icon="chevron-back"
					accessibilityLabel={t.common.goBack}
					variant="card"
					onPress={() => router.back()}
				/>
				<AppText variant="headline" className="flex-1">
					{t.handoff.codeTitle}
				</AppText>
			</View>

			{listing && pins.length > 0 ? (
				<Card className="items-center gap-4 py-6">
					<AppText variant="headline" className="text-center">
						{listing.title}
					</AppText>
					{/* Dark on light with a quiet zone, so cheap cameras read it reliably. */}
					<View className="rounded-3xl bg-foreground p-4">
						<QRCode
							value={encodePickupQr(listing.id, pins)}
							size={QR_SIZE}
							color={COLORS.screen}
							backgroundColor={COLORS.foreground}
						/>
					</View>
					<AppText variant="display" className="text-center tracking-widest">
						{pins.map((pin) => t.num(pin)).join("  ")}
					</AppText>
					<AppText variant="callout" tone="muted" className="text-center">
						{t.handoff.codeHint}
					</AppText>
					<AppText variant="caption" tone="subtle" className="text-center">
						{t.handoff.offline}
					</AppText>
				</Card>
			) : (
				<Card>
					<AppText variant="callout" tone="muted">
						{t.form.notFound}
					</AppText>
				</Card>
			)}
		</Screen>
	);
};

export default PickupCodeScreen;
