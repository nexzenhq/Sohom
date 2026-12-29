import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import { Screen } from "@/components/ui/Screen";
import { TextField } from "@/components/ui/TextField";
import { useVolunteer } from "@/hooks/useVolunteer";
import { useStrings } from "@/i18n";
import { normalizePhone } from "@/lib/phone";
import { useSessionStore } from "@/stores/session-store";

/** Asks for the name and phone an organizer needs before joining a shift. */
const VolunteerSignUpScreen = () => {
	const { eventId, shiftId } = useLocalSearchParams<{
		eventId: string;
		shiftId: string;
	}>();
	const router = useRouter();
	const t = useStrings();
	const { events, signUp, pending } = useVolunteer();
	const accountPhone = useSessionStore((s) => s.session?.phone);
	const [fullName, setFullName] = useState("");
	const [phone, setPhone] = useState(accountPhone ?? "");

	const event = events.find((item) => item.id === eventId);
	const shift = event?.shifts.find((item) => item.id === shiftId);

	const parsedPhone = normalizePhone(phone);
	const validPhone = parsedPhone.ok ? parsedPhone.value : null;
	const canSubmit = fullName.trim().length > 0 && validPhone !== null;

	const handleSubmit = () => {
		if (!validPhone) return;
		signUp({ eventId, shiftId, fullName: fullName.trim(), phone: validPhone }, () =>
			router.back(),
		);
	};

	return (
		<Screen role="none">
			<View className="min-h-11 flex-row items-center gap-3">
				<IconButton
					icon="chevron-back"
					accessibilityLabel={t.common.goBack}
					variant="card"
					onPress={() => router.back()}
				/>
				<AppText variant="headline" className="flex-1">
					{t.volunteer.signUpTitle}
				</AppText>
			</View>

			<Card className="gap-5">
				{event && shift ? (
					<View className="gap-1">
						<AppText variant="headline">{event.title}</AppText>
						<AppText variant="caption" tone="muted">
							{[
								event.place,
								t.day(shift.startsAt),
								`${t.clock(shift.startsAt)} - ${t.clock(shift.endsAt)}`,
							].join(" · ")}
						</AppText>
					</View>
				) : null}

				<TextField
					label={t.volunteer.fullName}
					icon="person-outline"
					value={fullName}
					onChangeText={setFullName}
					placeholder={t.volunteer.fullNamePlaceholder}
					autoComplete="name"
					autoCapitalize="words"
					maxLength={80}
				/>
				<TextField
					label={t.auth.phone}
					icon="call-outline"
					value={phone}
					onChangeText={setPhone}
					placeholder={t.auth.phonePlaceholder}
					keyboardType="phone-pad"
					autoComplete="tel"
					maxLength={20}
				/>

				<AppText variant="caption" tone="muted">
					{t.volunteer.contactPrivacy}
				</AppText>

				<View className="flex-row gap-2">
					<Button
						className="flex-1"
						label={t.form.cancel}
						onPress={() => router.back()}
					/>
					<Button
						className="flex-1"
						tone="primary"
						icon="checkmark"
						label={t.volunteer.signUp}
						loading={pending.signUp}
						disabled={!canSubmit}
						onPress={handleSubmit}
					/>
				</View>
			</Card>
		</Screen>
	);
};

export default VolunteerSignUpScreen;
