const QR_PREFIX = "sohom:pickup:";

/** A random 4-digit PIN that isn't already used on the same listing. */
export const newPin = (taken: readonly string[]) => {
	for (;;) {
		const pin = String(Math.floor(Math.random() * 10_000)).padStart(4, "0");
		if (!taken.includes(pin)) return pin;
	}
};

/** QR content for a claimer's waiting servings on one listing. No names, only PINs. */
export const encodePickupQr = (listingId: string, pins: readonly string[]) =>
	`${QR_PREFIX}${listingId}:${pins.join(",")}`;

/** Reads a scanned Sohom pickup QR, or null for any other code. */
export const decodePickupQr = (data: string) => {
	if (!data.startsWith(QR_PREFIX)) return null;
	const rest = data.slice(QR_PREFIX.length);
	const split = rest.lastIndexOf(":");
	if (split <= 0) return null;
	const pins = rest
		.slice(split + 1)
		.split(",")
		.filter((pin) => /^\d{4}$/.test(pin));
	if (pins.length === 0) return null;
	return { listingId: rest.slice(0, split), pins };
};
