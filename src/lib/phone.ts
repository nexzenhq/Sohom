/** Turns a typed number into +8801... form, like the server does. Empty input is ok with a null value. */
export const normalizePhone = (
	raw?: string,
): { ok: true; value: string | null } | { ok: false } => {
	const s = raw?.trim() ?? "";
	if (!s) return { ok: true, value: null };
	if (/[^0-9+\s\-().]/.test(s)) return { ok: false };
	const digits = s.replace(/\D/g, "");
	if (digits.length < 8 || digits.length > 15) return { ok: false };
	const hasPlus = s.startsWith("+");
	if (!hasPlus && digits.length === 11 && digits.startsWith("01")) {
		return { ok: true, value: `+880${digits.slice(1)}` };
	}
	return { ok: true, value: `+${digits}` };
};
