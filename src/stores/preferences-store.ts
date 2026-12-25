import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import type { UserPreferences } from "@/types/food";

interface PreferencesState extends UserPreferences {
	updatePreferences: (patch: Partial<UserPreferences>) => void;
}

/** Device-wide preferences. They survive sign-out. Persisted to AsyncStorage. */
export const usePreferencesStore = create<PreferencesState>()(
	persist(
		(set) => ({
			defaultRole: null,
			language: "en",
			notificationsEnabled: true,
			devPerfMonitorEnabled: false,
			updatePreferences: (patch) => set(patch),
		}),
		{
			name: "@food_service/preferences_store",
			storage: createJSONStorage(() => AsyncStorage),
			partialize: ({
				defaultRole,
				language,
				notificationsEnabled,
				devPerfMonitorEnabled,
			}) => ({
				defaultRole,
				language,
				notificationsEnabled,
				devPerfMonitorEnabled,
			}),
		},
	),
);
