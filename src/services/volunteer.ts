import { apiRequest } from "@/services/api";
import type { VolunteerEvent } from "@/types/volunteer";

export interface CreateEventInput {
	title: string;
	place: string;
	notes: string;
	/** When the first shift starts. */
	startsAt: number;
	shiftHours: number;
	shiftCount: number;
	slotsPerShift: number;
}

export interface ShiftSignUpInput {
	eventId: string;
	shiftId: string;
	fullName: string;
	phone: string;
}

/** Volunteer events on the Sohom server, which identifies the user by their token. */
export const volunteerRepository = {
	/** Events with a shift that hasn't ended yet, soonest first. */
	listUpcoming: () => apiRequest<VolunteerEvent[]>("/v1/volunteer/events"),

	createEvent: (input: CreateEventInput) =>
		apiRequest<VolunteerEvent>("/v1/volunteer/events", {
			method: "POST",
			body: input,
		}),

	/** Only the organizer or an admin can delete. */
	deleteEvent: async (id: string) => {
		const res = await apiRequest<{ ok: boolean }>(
			`/v1/volunteer/events/${encodeURIComponent(id)}`,
			{ method: "DELETE" },
		);
		return res.ok;
	},

	signUp: async ({ eventId, shiftId, fullName, phone }: ShiftSignUpInput) => {
		const res = await apiRequest<{ ok: boolean }>(
			`/v1/volunteer/events/${encodeURIComponent(eventId)}/shifts/${encodeURIComponent(shiftId)}/signup`,
			{ method: "POST", body: { fullName, phone } },
		);
		return res.ok;
	},

	leaveShift: async (eventId: string, shiftId: string) => {
		const res = await apiRequest<{ ok: boolean }>(
			`/v1/volunteer/events/${encodeURIComponent(eventId)}/shifts/${encodeURIComponent(shiftId)}/signup`,
			{ method: "DELETE" },
		);
		return res.ok;
	},
};
