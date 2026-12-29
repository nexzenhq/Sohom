import * as Location from "expo-location";
import { Linking } from "react-native";
import { create } from "zustand";

import { GeoPoint } from "@/types/food";

export type LocationPermissionState = "undetermined" | "granted" | "denied";

interface LocationState {
	permission: LocationPermissionState;
	coords: GeoPoint | null;
	accuracy: number | null;
	isLoading: boolean;
	error: string | null;
	retry: () => Promise<void>;
}

/** No position and none on the way: the user has to allow location first. */
export const selectNeedsLocation = (state: LocationState) =>
	state.coords === null && !state.isLoading;

/**
 * App-wide foreground GPS state. One watcher feeds every screen.
 * Read it with `useLocationStore(selector)`; start it once with `startLocationTracking()`.
 */
export const useLocationStore = create<LocationState>()(() => ({
	permission: "undetermined",
	coords: null,
	accuracy: null,
	isLoading: false,
	error: null,
	retry: async () => {
		if (await fetchInitialPosition()) return;
		// Once blocked, the system dialog no longer opens; only Settings can turn it back on.
		const { granted, canAskAgain } = await Location.getForegroundPermissionsAsync();
		if (!granted && !canAskAgain) await Linking.openSettings();
	},
}));

const { setState } = useLocationStore;

const applyFix = (loc: Location.LocationObject) => {
	const now = Date.now();
	setState({
		coords: {
			latitude: loc.coords.latitude,
			longitude: loc.coords.longitude,
			accuracy: loc.coords.accuracy,
			timestamp: now,
		},
		accuracy: loc.coords.accuracy,
		isLoading: false,
		error: null,
	});
};

/** Requests permission and takes one fix. Resolves to whether permission was granted. */
const fetchInitialPosition = async (): Promise<boolean> => {
	setState((state) => ({ isLoading: state.coords === null, error: null }));
	try {
		const { status } = await Location.requestForegroundPermissionsAsync();
		if (status !== "granted") {
			setState({
				permission: "denied",
				error: "Location permission denied",
				isLoading: false,
			});
			return false;
		}
		setState({ permission: "granted" });
		applyFix(
			await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
		);
		return true;
	} catch (err) {
		setState({
			error: err instanceof Error ? err.message : "Failed to acquire GPS fix",
			isLoading: false,
		});
		return false;
	}
};

/**
 * Starts the single GPS watcher and staleness check. Returns a cleanup function.
 * Call once from the root layout.
 */
export const startLocationTracking = () => {
	let active = true;
	let subscription: Location.LocationSubscription | null = null;

	(async () => {
		const granted = await fetchInitialPosition();
		if (!granted || !active) return;
		try {
			const sub = await Location.watchPositionAsync(
				{ accuracy: Location.Accuracy.High, timeInterval: 3000, distanceInterval: 5 },
				(loc) => {
					if (active) applyFix(loc);
				},
			);
			if (active) subscription = sub;
			else sub.remove();
		} catch (err) {
			if (active) {
				setState({
					error: err instanceof Error ? err.message : "Location watcher failed",
				});
			}
		}
	})();

	return () => {
		active = false;
		subscription?.remove();
	};
};
