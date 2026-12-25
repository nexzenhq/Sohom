import type { FoodRole } from "@/types/food";

/**
 * Colors needed as plain strings in JS (gradients, Leaflet HTML, navigation theme).
 * Keep in sync with the @theme block in src/global.css.
 */
export const COLORS = {
	screen: "#0c0c0f",
	card: "#1b1b1f",
	foreground: "#f4f4f6",
	muted: "#a1a1aa",
	subtle: "#6e6e76",
	border: "#ffffff14",
	paused: "#71717a",
	/** Leaflet map pin drop shadow. */
	pinShadow: "#00000073",
} as const;

export type RoleKey = "looking" | "serving" | "none";

export interface RoleTheme {
	/** Accent for buttons, highlights and selected states. Applied as `--color-accent`. */
	accent: string;
	/** Top-to-bottom stops for the hero glow behind each screen. */
	glow: readonly [string, string];
	label: string;
}

/** Each role gets its own color so it's obvious which mode you're in. */
export const ROLE_THEMES: Record<RoleKey, RoleTheme> = {
	none: { accent: "#b9a3ff", glow: ["#6b3fd4", "#2a1760"], label: "No role yet" },
	looking: { accent: "#5eead4", glow: ["#0f8f7e", "#0a3a36"], label: "Looking for food" },
	serving: { accent: "#fdba74", glow: ["#d9682a", "#5a2410"], label: "Serving food" },
};

export const roleKey = (role: FoodRole): RoleKey => role ?? "none";
