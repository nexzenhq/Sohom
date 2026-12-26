import AsyncStorage from "@react-native-async-storage/async-storage";
import { getLocales } from "expo-localization";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { Language, UserPreferences } from "@/types/food";

interface PreferencesState extends UserPreferences {
	/** False until saved preferences are restored. Gate redirects on it to avoid flashes. */
	hasHydrated: boolean;
	updatePreferences: (patch: Partial<UserPreferences>) => void;
}

/** Bangla when the phone is set to Bangla, English otherwise. Only used before the user picks. */
const deviceLanguage = (): Language =>
	getLocales()[0]?.languageCode === "bn" ? "bn" : "en";

/** Device-wide preferences. They survive sign-out. Persisted to AsyncStorage. */
export const usePreferencesStore = create<PreferencesState>()(
	persist(
		(set) => ({
			hasHydrated: false,
			defaultRole: null,
			language: deviceLanguage(),
			exploreView: "map",
			hasOnboarded: false,
			notificationsEnabled: true,
			devPerfMonitorEnabled: false,
			liteMode: false,
			updatePreferences: (patch) => set(patch),
		}),
		{
			name: "@food_service/preferences_store",
			storage: createJSONStorage(() => AsyncStorage),
			// Save only the preference fields, not the runtime flag or the setter.
			partialize: ({
				language,
				defaultRole,
				exploreView,
				hasOnboarded,
				notificationsEnabled,
				devPerfMonitorEnabled,
				liteMode,
			}): UserPreferences => ({
				language,
				defaultRole,
				exploreView,
				hasOnboarded,
				notificationsEnabled,
				devPerfMonitorEnabled,
				liteMode,
			}),
			onRehydrateStorage: () => () => {
				usePreferencesStore.setState({ hasHydrated: true });
			},
		},
	),
);
