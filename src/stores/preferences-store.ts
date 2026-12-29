import { getLocales } from "expo-localization";
import { Uniwind } from "uniwind";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { isWebServer, persistStorage } from "@/lib/persist-storage";
import type { Language, ThemePreference, UserPreferences } from "@/types/food";

interface PreferencesState extends UserPreferences {
	/** False until saved preferences are restored. Gate redirects on it to avoid flashes. */
	hasHydrated: boolean;
	updatePreferences: (patch: Partial<UserPreferences>) => void;
}

/** Bangla when the phone is set to Bangla, English otherwise. Only used before the user picks. */
const deviceLanguage = (): Language =>
	getLocales()[0]?.languageCode === "bn" ? "bn" : "en";

const applyTheme = (theme: ThemePreference) => {
	if (isWebServer()) return;
	Uniwind.setTheme(theme);
};

/** Device-wide preferences. They survive sign-out. Persisted to AsyncStorage. */
export const usePreferencesStore = create<PreferencesState>()(
	persist(
		(set) => ({
			hasHydrated: false,
			language: deviceLanguage(),
			theme: "system",
			exploreView: "map",
			hasOnboarded: false,
			notificationsEnabled: true,
			devPerfMonitorEnabled: false,
			updatePreferences: (patch) => {
				if (patch.theme) applyTheme(patch.theme);
				set(patch);
			},
		}),
		{
			name: "@food_service/preferences_store",
			storage: persistStorage,
			// Save only the preference fields, not the runtime flag or the setter.
			partialize: ({
				language,
				theme,
				exploreView,
				hasOnboarded,
				notificationsEnabled,
				devPerfMonitorEnabled,
			}): UserPreferences => ({
				language,
				theme,
				exploreView,
				hasOnboarded,
				notificationsEnabled,
				devPerfMonitorEnabled,
			}),
			onRehydrateStorage: () => (state) => {
				applyTheme(state?.theme ?? "system");
				usePreferencesStore.setState({ hasHydrated: true });
			},
		},
	),
);
