import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useStrings } from "@/i18n";
import {
	type CreateEventInput,
	type ShiftSignUpInput,
	volunteerRepository,
} from "@/services/volunteer";
import { useNoticeStore } from "@/stores/notice-store";
import type { VolunteerEvent } from "@/types/volunteer";

const volunteerKey = ["volunteer"] as const;
const EMPTY_EVENTS: VolunteerEvent[] = [];

/** Upcoming volunteer events and the actions on them. Same `pending.<action>` pattern as listings. */
export const useVolunteer = () => {
	const queryClient = useQueryClient();
	const t = useStrings();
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
		mutationFn: volunteerRepository.deleteEvent,
		onSuccess: (deleted) => {
			if (deleted) showNotice("info", t.notice.eventDeleted);
		},
	});

	const signUpMutation = useMutation({
		...defaults,
		mutationFn: volunteerRepository.signUp,
		onSuccess: (ok) =>
			ok
				? showNotice("success", t.notice.signedUp)
				: showNotice("warning", t.notice.shiftFull),
	});

	const leaveMutation = useMutation({
		...defaults,
		mutationFn: (ids: { eventId: string; shiftId: string }) =>
			volunteerRepository.leaveShift(ids.eventId, ids.shiftId),
		onSuccess: (ok) => {
			if (ok) showNotice("info", t.notice.leftShift);
		},
	});

	return {
		events: eventsQuery.data ?? EMPTY_EVENTS,
		isLoading: eventsQuery.isLoading,
		loadFailed: eventsQuery.isLoadingError,
		refresh: () => queryClient.invalidateQueries({ queryKey: volunteerKey }),
		pending: {
			create: createMutation.isPending,
			delete: deleteMutation.isPending,
			signUp: signUpMutation.isPending,
			leave: leaveMutation.isPending,
		},
		createEvent: (input: CreateEventInput, onDone?: () => void) =>
			createMutation.mutate(input, { onSuccess: onDone }),
		deleteEvent: (id: string) => deleteMutation.mutate(id),
		signUp: (input: ShiftSignUpInput, onDone?: () => void) =>
			signUpMutation.mutate(input, { onSuccess: onDone }),
		leaveShift: (eventId: string, shiftId: string) =>
			leaveMutation.mutate({ eventId, shiftId }),
	};
};
