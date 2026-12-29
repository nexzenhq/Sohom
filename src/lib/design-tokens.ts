import { useUniwind } from "uniwind";

import type { FoodRole } from "@/types/food";

export type ThemeMode = "light" | "dark";
export type ThemePreference = "system" | ThemeMode;

export interface ThemeColors {
	screen: string;
	card: string;
	foreground: string;
	muted: string;
	subtle: string;
	border: string;
	paused: string;
	pinShadow: string;
}

/**
 * Colors needed as plain strings in JS (gradients, Leaflet HTML, navigation theme, QR).
 * Keep in sync with the @layer theme block in src/global.css.
 */
export const THEME_COLORS: Record<ThemeMode, ThemeColors> = {
	light: {
		screen: "#F5F6F3",
		card: "#FFFFFF",
		foreground: "#051F20",
		muted: "#4F5C57",
		subtle: "#66726C",
		border: "#051F2014",
		paused: "#66726C",
		pinShadow: "#051F204D",
	},
	dark: {
		screen: "#0F1312",
		card: "#191E1C",
		foreground: "#F0F3F1",
		muted: "#A7B1AC",
		subtle: "#84908A",
		border: "#FFFFFF1A",
		paused: "#84908A",
		pinShadow: "#00000073",
	},
};

export type RoleKey = "looking" | "serving" | "none";

export interface RoleTheme {
	/** Accent for buttons, highlights and selected states. Applied as `--color-accent`. */
	accent: string;
	/** High-contrast text/icon color over `--color-accent`. */
	accentForeground: string;
	/** Top-to-bottom stops for the hero glow behind each screen. */
	glow: readonly [string, string];
}

const UNIFIED_LIGHT: RoleTheme = {
	accent: "#235347",
	accentForeground: "#FFFFFF",
	glow: ["#E3EBE4", "#EDF1EC"],
};

const UNIFIED_DARK: RoleTheme = {
	accent: "#8EB69B",
	accentForeground: "#051F20",
	glow: ["#18231F", "#131A17"],
};

/**
 * Unified forest theme shared across General and Host accounts so the whole app
 * keeps one calm, consistent look.
 */
export const ROLE_THEMES_BY_MODE: Record<ThemeMode, Record<RoleKey, RoleTheme>> = {
	light: {
		none: UNIFIED_LIGHT,
		looking: UNIFIED_LIGHT,
		serving: UNIFIED_LIGHT,
	},
	dark: {
		none: UNIFIED_DARK,
		looking: UNIFIED_DARK,
		serving: UNIFIED_DARK,
	},
};

export const roleKey = (role: FoodRole): RoleKey => role ?? "none";

export const getColors = (mode: ThemeMode): ThemeColors => THEME_COLORS[mode];

export const getRoleTheme = (role: RoleKey, mode: ThemeMode): RoleTheme =>
	ROLE_THEMES_BY_MODE[mode][role];

/** Resolves Uniwind's active theme to `"light"` or `"dark"`. */
export const useThemeMode = (): ThemeMode => {
	const { theme } = useUniwind();
	return theme === "light" ? "light" : "dark";
};
