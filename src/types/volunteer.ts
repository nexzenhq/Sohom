/** One time slot of a volunteer event. */
export interface VolunteerShift {
	id: string;
	startsAt: number;
	endsAt: number;
	slots: number;
	volunteers: string[];
}

/** A food drive or big event (e.g. a wedding's leftovers) that needs helpers in shifts. */
export interface VolunteerEvent {
	id: string;
	title: string;
	place: string;
	notes: string;
	organizer: string;
	createdAt: number;
	shifts: VolunteerShift[];
}
