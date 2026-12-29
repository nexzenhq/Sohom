import { type Href, useRouter } from "expo-router";
import { ActivityIndicator, Linking, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { IconButton } from "@/components/ui/IconButton";
import { ListRow } from "@/components/ui/ListRow";
import { LoadError } from "@/components/ui/LoadError";
import { Screen } from "@/components/ui/Screen";
import { useVolunteer } from "@/hooks/useVolunteer";
import { useStrings } from "@/i18n";
import { useNoticeStore } from "@/stores/notice-store";
import {
	selectAdminActive,
	selectUsername,
	useSessionStore,
} from "@/stores/session-store";

/**
 * Upcoming volunteer events with shifts to sign up for or leave.
 * Volunteer names and phones are shown to the organizer only; everyone else sees counts.
 */
const VolunteerScreen = () => {
	const router = useRouter();
	const t = useStrings();
	const username = useSessionStore(selectUsername);
	const isAdmin = useSessionStore(selectAdminActive);
	const showNotice = useNoticeStore((s) => s.showNotice);
	const { events, isLoading, loadFailed, refresh, pending, leaveShift, deleteEvent } =
		useVolunteer();

	const callVolunteer = (phone: string) => {
		Linking.openURL(`tel:${phone}`).catch(() =>
			showNotice("error", t.notice.cantOpenLink),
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
					{t.volunteer.title}
				</AppText>
				{username ? (
					<Button
						size="compact"
						tone="primary"
						icon="add"
						label={t.volunteer.create}
						onPress={() => router.push("/volunteer-new" as Href)}
					/>
				) : null}
			</View>

			{username ? null : (
				<Card>
					<AppText variant="callout" tone="muted">
						{t.volunteer.signedOut}
					</AppText>
				</Card>
			)}

			{isLoading ? <ActivityIndicator colorClassName="accent-accent" /> : null}
			{loadFailed ? <LoadError onRetry={refresh} /> : null}
			{!isLoading && !loadFailed && events.length === 0 ? (
				<Card>
					<EmptyState
						icon="calendar-outline"
						title={t.volunteer.empty}
						hint={t.volunteer.emptyHint}
					/>
				</Card>
			) : null}

			{events.map((event) => {
				const isOrganizer = event.organizer === username;
				const firstStart = event.shifts[0]?.startsAt ?? event.createdAt;
				return (
					<Card key={event.id} className="gap-3">
						<View className="gap-1">
							{isOrganizer ? (
								<Badge label={t.volunteer.organizing} tone="accent" dot />
							) : null}
							<AppText variant="headline">{event.title}</AppText>
							<AppText variant="caption" tone="muted">
								{[event.place, t.day(firstStart), t.volunteer.by(event.organizer)].join(
									" · ",
								)}
							</AppText>
							{event.notes ? (
								<AppText variant="callout" tone="muted">
									{event.notes}
								</AppText>
							) : null}
						</View>

						{event.shifts.map((shift) => {
							const joined = username !== null && shift.volunteers.includes(username);
							const full = shift.volunteers.length >= shift.slots;
							return (
								<View key={shift.id} className="gap-1 border-t border-border pt-3">
									<View className="flex-row items-center gap-3">
										<View className="flex-1 gap-0.5">
											<AppText variant="callout" className="font-sans-medium">
												{`${t.clock(shift.startsAt)} - ${t.clock(shift.endsAt)}`}
											</AppText>
											<AppText variant="caption" tone="muted">
												{t.volunteer.filled(shift.volunteers.length, shift.slots)}
											</AppText>
										</View>
										{joined ? (
											<Button
												size="compact"
												tone="danger"
												icon="exit-outline"
												label={t.volunteer.leave}
												loading={pending.leave}
												onPress={() => leaveShift(event.id, shift.id)}
											/>
										) : (
											<Button
												size="compact"
												tone="primary"
												icon={full ? undefined : "hand-right-outline"}
												label={full ? t.volunteer.full : t.volunteer.signUp}
												disabled={full || !username}
												onPress={() =>
													router.push({
														pathname: "/volunteer-signup",
														params: { eventId: event.id, shiftId: shift.id },
													})
												}
											/>
										)}
									</View>
									{isOrganizer
										? shift.contacts?.map((contact) => (
												<ListRow
													key={contact.username}
													icon="call-outline"
													title={contact.fullName || contact.username}
													subtitle={contact.phone || undefined}
													onPress={
														contact.phone ? () => callVolunteer(contact.phone) : undefined
													}
												/>
											))
										: null}
								</View>
							);
						})}

						{isOrganizer || isAdmin ? (
							<Button
								size="compact"
								tone="ghost"
								icon="trash-outline"
								label={t.volunteer.delete}
								loading={pending.delete}
								onPress={() => deleteEvent(event.id)}
							/>
						) : null}
					</Card>
				);
			})}
		</Screen>
	);
};

export default VolunteerScreen;
