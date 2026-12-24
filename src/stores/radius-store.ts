import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export const RADIUS_OPTIONS_KM = [1, 3, 5, 10] as const;

interface RadiusState {
  radiusKm: number;
  setRadiusKm: (radiusKm: number) => void;
}

/** Search radius shared by the home screen, map and profile. Persisted to AsyncStorage. */
export const useRadiusStore = create<RadiusState>()(
  persist(
    (set) => ({
      radiusKm: 5,
      setRadiusKm: (radiusKm) => set({ radiusKm }),
    }),
    {
      name: '@food_service/search_radius',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ radiusKm }) => ({ radiusKm }),
    }
  )
);
