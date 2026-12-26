import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useStrings } from "@/i18n";
import { type CreateEventInput, volunteerRepository } from "@/services/volunteer";
import { useNoticeStore } from "@/stores/notice-store";
import { selectUsername, useSessionStore } from "@/stores/session-store";
import type { VolunteerEvent } from "@/types/volunteer";

const volunteerKey = ["volunteer"] as const;
const EMPTY_EVENTS: VolunteerEvent[] = [];

/** Upcoming volunteer events and the actions on them. Same `pending.<action>` pattern as listings. */
export const useVolunteer = () => {
	const queryClient = useQueryClient();
	const t = useStrings();
	const username = useSessionStore(selectUsername);
	const showNotice = useNoticeStore((s) => s.showNotice);

	const eventsQuery = useQuery({
		queryKey: volunteerKey,
		queryFn: volunteerRepository.listUpcoming,
	});

	const defaults = {
		onSettled: () => {
			void queryClient.invalidateQueries({ queryKey: volunteerKey });
		},
		onError: (error: Error) => {
			if (__DEV__) console.warn("[volunteer] action failed", error);
			showNotice("error", t.notice.actionFailed);
		},
	};

	const createMutation = useMutation({
		...defaults,
		mutationFn: (input: CreateEventInput) => volunteerRepository.createEvent(input),
		onSuccess: () => showNotice("success", t.notice.eventCreated),
	});

	const deleteMutation = useMutation({
		...defaults,
		mutationFn: ({ id, organizer }: { id: string; organizer: string }) =>
			volunteerRepository.deleteEvent(id, organizer),
		onSuccess: (deleted) => {
			if (deleted) showNotice("info", t.notice.eventDeleted);
		},
	});

	const signUpMutation = useMutation({
		...defaults,
		mutationFn: (ids: { eventId: string; shiftId: string; username: string }) =>
			volunteerRepository.signUp(ids.eventId, ids.shiftId, ids.username),
		onSuccess: (ok) =>
			ok
				? showNotice("success", t.notice.signedUp)
				: showNotice("warning", t.notice.shiftFull),
	});

	const leaveMutation = useMutation({
		...defaults,
		mutationFn: (ids: { eventId: string; shiftId: string; username: string }) =>
			volunteerRepository.leaveShift(ids.eventId, ids.shiftId, ids.username),
		onSuccess: (ok) => {
			if (ok) showNotice("info", t.notice.leftShift);
		},
	});

	return {
		events: eventsQuery.data ?? EMPTY_EVENTS,
		isLoading: eventsQuery.isLoading,
		pending: {
			create: createMutation.isPending,
			delete: deleteMutation.isPending,
			signUp: signUpMutation.isPending,
			leave: leaveMutation.isPending,
		},
		createEvent: (input: Omit<CreateEventInput, "organizer">, onDone?: () => void) => {
			if (!username) return;
			createMutation.mutate({ ...input, organizer: username }, { onSuccess: onDone });
		},
		deleteEvent: (id: string) => {
			if (username) deleteMutation.mutate({ id, organizer: username });
		},
		signUp: (eventId: string, shiftId: string) => {
			if (username) signUpMutation.mutate({ eventId, shiftId, username });
		},
		leaveShift: (eventId: string, shiftId: string) => {
			if (username) leaveMutation.mutate({ eventId, shiftId, username });
		},
	};
};
