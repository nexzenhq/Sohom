import { apiRequest, isRemoteApiEnabled } from "@/services/api";
import { serial, storage } from "@/services/storage";
import type { VolunteerEvent, VolunteerShift } from "@/types/volunteer";

const HOUR_MS = 60 * 60 * 1000;

export interface CreateEventInput {
	title: string;
	place: string;
	notes: string;
	organizer: string;
	/** When the first shift starts. */
	startsAt: number;
	shiftHours: number;
	shiftCount: number;
	slotsPerShift: number;
}

export interface VolunteerRepository {
	/** Events with a shift that hasn't ended yet, soonest first. */
	listUpcoming: () => Promise<VolunteerEvent[]>;
	createEvent: (input: CreateEventInput) => Promise<VolunteerEvent>;
	/** Only the organizer can delete. */
	deleteEvent: (id: string, organizer: string) => Promise<boolean>;
	signUp: (eventId: string, shiftId: string, username: string) => Promise<boolean>;
	leaveShift: (eventId: string, shiftId: string, username: string) => Promise<boolean>;
}

/** Back-to-back shifts starting at `startsAt`. */
const buildShifts = (
	startsAt: number,
	hours: number,
	count: number,
	slots: number,
): VolunteerShift[] =>
	Array.from({ length: count }, (_, i) => ({
		id: `shift-${startsAt}-${i}`,
		startsAt: startsAt + i * hours * HOUR_MS,
		endsAt: startsAt + (i + 1) * hours * HOUR_MS,
		slots,
		volunteers: [],
	}));

/** One sample event so the screen isn't empty on first open. */
const buildDemoEvent = (now: number): VolunteerEvent => {
	const tomorrow6pm = new Date(now);
	tomorrow6pm.setDate(tomorrow6pm.getDate() + 1);
	tomorrow6pm.setHours(18, 0, 0, 0);
	return {
		id: "demo-wedding-drive",
		title: "Wedding leftovers drive",
		place: "Community center hall",
		notes: "Pack and deliver leftover meals to nearby shelters.",
		organizer: "chef_rahim",
		createdAt: now,
		shifts: buildShifts(tomorrow6pm.getTime(), 2, 2, 4),
	};
};

const loadEvents = async () => {
	const stored = await storage.getVolunteerEvents();
	if (stored) return stored;
	const seeded = [buildDemoEvent(Date.now())];
	await storage.setVolunteerEvents(seeded);
	return seeded;
};

/** Applies `change` to one shift and saves. `change` returns null to refuse. */
const updateShift = (
	eventId: string,
	shiftId: string,
	change: (shift: VolunteerShift) => VolunteerShift | null,
) =>
	serial(async () => {
		const events = await loadEvents();
		let changed = false;
		const next = events.map((event) =>
			event.id !== eventId
				? event
				: {
						...event,
						shifts: event.shifts.map((shift) => {
							if (shift.id !== shiftId) return shift;
							const updated = change(shift);
							if (!updated) return shift;
							changed = true;
							return updated;
						}),
					},
		);
		if (changed) await storage.setVolunteerEvents(next);
		return changed;
	});

/**
 * Local AsyncStorage mock: data stays on this phone, so it only demos the flow.
 * Needs a shared backend before volunteers on different phones can coordinate.
 */
const localVolunteerRepository: VolunteerRepository = {
	listUpcoming: () =>
		serial(async () => {
			const now = Date.now();
			const events = await loadEvents();
			return events
				.filter((event) => event.shifts.some((shift) => shift.endsAt > now))
				.sort((a, b) => (a.shifts[0]?.startsAt ?? 0) - (b.shifts[0]?.startsAt ?? 0));
		}),

	createEvent: (input) =>
		serial(async () => {
			const now = Date.now();
			const events = await loadEvents();
			const created: VolunteerEvent = {
				id: `event-${now}`,
				title: input.title.trim(),
				place: input.place.trim(),
				notes: input.notes.trim(),
				organizer: input.organizer,
				createdAt: now,
				shifts: buildShifts(
					input.startsAt,
					input.shiftHours,
					input.shiftCount,
					input.slotsPerShift,
				),
			};
			await storage.setVolunteerEvents([created, ...events]);
			return created;
		}),

	deleteEvent: (id, organizer) =>
		serial(async () => {
			const events = await loadEvents();
			const next = events.filter((e) => !(e.id === id && e.organizer === organizer));
			if (next.length === events.length) return false;
			await storage.setVolunteerEvents(next);
			return true;
		}),

	signUp: (eventId, shiftId, username) =>
		updateShift(eventId, shiftId, (shift) =>
			shift.volunteers.includes(username) || shift.volunteers.length >= shift.slots
				? null
				: { ...shift, volunteers: [...shift.volunteers, username] },
		),

	leaveShift: (eventId, shiftId, username) =>
		updateShift(eventId, shiftId, (shift) =>
			shift.volunteers.includes(username)
				? { ...shift, volunteers: shift.volunteers.filter((v) => v !== username) }
				: null,
		),
};

const remoteVolunteerRepository: VolunteerRepository = {
	listUpcoming: () => apiRequest<VolunteerEvent[]>("/v1/volunteer/events"),

	createEvent: (input) =>
		apiRequest<VolunteerEvent>("/v1/volunteer/events", {
			method: "POST",
			body: {
				title: input.title,
				place: input.place,
				notes: input.notes,
				startsAt: input.startsAt,
				shiftHours: input.shiftHours,
				shiftCount: input.shiftCount,
				slotsPerShift: input.slotsPerShift,
			},
		}),

	deleteEvent: async (id) => {
		const res = await apiRequest<{ ok: boolean }>(
			`/v1/volunteer/events/${encodeURIComponent(id)}`,
			{ method: "DELETE" },
		);
		return res.ok;
	},

	signUp: async (eventId, shiftId) => {
		const res = await apiRequest<{ ok: boolean }>(
			`/v1/volunteer/events/${encodeURIComponent(eventId)}/shifts/${encodeURIComponent(shiftId)}/signup`,
			{ method: "POST" },
		);
		return res.ok;
	},

	leaveShift: async (eventId, shiftId) => {
		const res = await apiRequest<{ ok: boolean }>(
			`/v1/volunteer/events/${encodeURIComponent(eventId)}/shifts/${encodeURIComponent(shiftId)}/signup`,
			{ method: "DELETE" },
		);
		return res.ok;
	},
};

export const volunteerRepository: VolunteerRepository = isRemoteApiEnabled
	? remoteVolunteerRepository
	: localVolunteerRepository;
