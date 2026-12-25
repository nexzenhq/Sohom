/** A helpful contact. `phone` is null while it is still a placeholder. */
export interface HelpContact {
	/** Also the key of its label in `strings.contacts`. */
	id: "emergency" | "hospital" | "police" | "fire" | "ngo";
	phone: string | null;
}

/**
 * 999 is Bangladesh's real national emergency line. The local numbers are placeholders
 * until each area's contacts are collected; null shows "01XXX-XXXXXX" and doesn't dial.
 */
export const HELP_CONTACTS: readonly HelpContact[] = [
	{ id: "emergency", phone: "999" },
	{ id: "hospital", phone: null },
	{ id: "police", phone: null },
	{ id: "fire", phone: null },
	{ id: "ngo", phone: null },
];

/** Sohom's own contact details. Placeholders until the pilot has real ones. */
export const SOHOM_CONTACT = {
	supportPhone: null as string | null,
	email: "support@sohom.example",
} as const;

export const PLACEHOLDER_PHONE = "01XXX-XXXXXX";

/** `tel:` link with spaces and dashes stripped. */
export const telUrl = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
