import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { IconButton } from "@/components/ui/IconButton";
import { Screen } from "@/components/ui/Screen";
import { Stepper } from "@/components/ui/Stepper";
import { TextField } from "@/components/ui/TextField";
import { useNow } from "@/hooks/useNow";
import { useVolunteer } from "@/hooks/useVolunteer";
import { useStrings } from "@/i18n";

const DAYS_AHEAD = 7;
const SHIFT_HOURS = [1, 2, 3, 4] as const;

/** Midnight of `now`'s day plus `offset` days, as a timestamp. */
const dayStart = (now: number, offset: number) => {
	const d = new Date(now);
	d.setHours(0, 0, 0, 0);
	d.setDate(d.getDate() + offset);
	return d.getTime();
};

/** Create a volunteer event: when it starts and how many back-to-back shifts it needs. */
const NewVolunteerEventScreen = () => {
	const router = useRouter();
	const t = useStrings();
	const { createEvent, pending } = useVolunteer();
	const now = useNow();
	const [title, setTitle] = useState("");
	const [place, setPlace] = useState("");
	const [notes, setNotes] = useState("");
	const [dayOffset, setDayOffset] = useState(1);
	const [startHour, setStartHour] = useState(18);
	const [shiftHours, setShiftHours] = useState(2);
	const [shiftCount, setShiftCount] = useState(2);
	const [slots, setSlots] = useState(4);

	const startsAt = dayStart(now, dayOffset) + startHour * 60 * 60 * 1000;
	const canSubmit = title.trim().length > 0 && place.trim().length > 0 && startsAt > now;

	const dayOptions = Array.from({ length: DAYS_AHEAD }, (_, offset) => ({
		value: offset,
		label:
			offset === 0
				? t.volunteer.today
				: offset === 1
					? t.volunteer.tomorrow
					: t.day(dayStart(now, offset)),
	}));
	const hourOptions = SHIFT_HOURS.map((h) => ({ value: h, label: t.volunteer.hours(h) }));

	const handleSubmit = () =>
		createEvent(
			{ title, place, notes, startsAt, shiftHours, shiftCount, slotsPerShift: slots },
			() => router.back(),
		);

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
					{t.volunteer.formTitle}
				</AppText>
			</View>

			<Card className="gap-5">
				<TextField
					label={t.volunteer.name}
					icon="people-outline"
					value={title}
					onChangeText={setTitle}
					placeholder={t.volunteer.namePlaceholder}
					maxLength={60}
				/>
				<TextField
					label={t.volunteer.place}
					icon="location-outline"
					value={place}
					onChangeText={setPlace}
					placeholder={t.volunteer.placePlaceholder}
					maxLength={80}
				/>
				<TextField
					label={t.volunteer.notes}
					icon="document-text-outline"
					value={notes}
					onChangeText={setNotes}
					placeholder={t.volunteer.notesPlaceholder}
					maxLength={200}
					multiline
				/>

				<View className="gap-1">
					<AppText variant="label" tone="muted" className="px-1">
						{t.volunteer.day}
					</AppText>
					<ChipGroup options={dayOptions} value={dayOffset} onChange={setDayOffset} />
				</View>

				<Stepper
					label={t.volunteer.startTime}
					value={t.clock(startsAt)}
					lessLabel={t.volunteer.earlier}
					moreLabel={t.volunteer.later}
					canLess={startHour > 0}
					canMore={startHour < 23}
					onLess={() => setStartHour((h) => h - 1)}
					onMore={() => setStartHour((h) => h + 1)}
				/>

				<View className="gap-1">
					<AppText variant="label" tone="muted" className="px-1">
						{t.volunteer.shiftLength}
					</AppText>
					<ChipGroup options={hourOptions} value={shiftHours} onChange={setShiftHours} />
				</View>

				<Stepper
					label={t.volunteer.shiftCount}
					value={t.num(shiftCount)}
					lessLabel={t.volunteer.fewer}
					moreLabel={t.volunteer.more}
					canLess={shiftCount > 1}
					canMore={shiftCount < 4}
					onLess={() => setShiftCount((n) => n - 1)}
					onMore={() => setShiftCount((n) => n + 1)}
				/>

				<Stepper
					label={t.volunteer.slots}
					value={t.num(slots)}
					lessLabel={t.volunteer.fewer}
					moreLabel={t.volunteer.more}
					canLess={slots > 1}
					canMore={slots < 20}
					onLess={() => setSlots((n) => n - 1)}
					onMore={() => setSlots((n) => n + 1)}
				/>

				{!canSubmit ? (
					<AppText variant="caption" tone="muted">
						{t.volunteer.needName}
					</AppText>
				) : null}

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
						label={t.volunteer.create}
						loading={pending.create}
						disabled={!canSubmit}
						onPress={handleSubmit}
					/>
				</View>
			</Card>
		</Screen>
	);
};

export default NewVolunteerEventScreen;
