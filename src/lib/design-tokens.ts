import type { FoodRole } from "@/types/food";

/**
 * Colors needed as plain strings in JS (gradients, Leaflet HTML, navigation theme).
 * Keep in sync with the @theme block in src/global.css.
 */
export const COLORS = {
	screen: "#090e0c",
	card: "#131a17",
	foreground: "#f1f7f4",
	muted: "#9fb0a8",
	subtle: "#66766f",
	border: "#ffffff14",
	paused: "#66766f",
	/** Leaflet map pin drop shadow. */
	pinShadow: "#00000073",
} as const;

export type RoleKey = "looking" | "serving" | "none";

export interface RoleTheme {
	/** Accent for buttons, highlights and selected states. Applied as `--color-accent`. */
	accent: string;
	/** Top-to-bottom stops for the hero glow behind each screen. */
	glow: readonly [string, string];
}

/**
 * Each role gets its own color so it's obvious which mode you're in, all sampled from
 * the logo gradient (green -> teal -> sky). Labels live in `@/i18n`.
 */
export const ROLE_THEMES: Record<RoleKey, RoleTheme> = {
	none: { accent: "#28dda5", glow: ["#12805f", "#08302a"] },
	looking: { accent: "#67c6da", glow: ["#1f7f96", "#0a2e38"] },
	serving: { accent: "#1be486", glow: ["#0f8f50", "#073620"] },
};

export const roleKey = (role: FoodRole): RoleKey => role ?? "none";
