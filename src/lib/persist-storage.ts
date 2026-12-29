import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import { createJSONStorage, type StateStorage } from "zustand/middleware";

export const isWebServer = () => Platform.OS === "web" && typeof window === "undefined";

const noopStorage: StateStorage = {
	// Async like AsyncStorage: a sync answer would rehydrate a store before it is assigned.
	getItem: async () => null,
	setItem: () => undefined,
	removeItem: () => undefined,
};

/**
 * SSR-safe storage adapter for Zustand `persist`.
 * On native and in the browser it delegates to AsyncStorage; during Expo Web SSR
 * (Node.js, where `window` is undefined) it no-ops instead of crashing `localStorage`.
 */
export const persistStorage = createJSONStorage(() =>
	isWebServer() ? noopStorage : AsyncStorage,
);
