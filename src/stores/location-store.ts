import * as Location from 'expo-location';
import { create } from 'zustand';

import { GeoPoint } from '@/types/food';

export type LocationPermissionState = 'undetermined' | 'granted' | 'denied';

const STALE_THRESHOLD_MS = 20_000;
const STALE_CHECK_MS = 5_000;

interface LocationState {
  permission: LocationPermissionState;
  coords: GeoPoint | null;
  accuracy: number | null;
  isStale: boolean;
  isLoading: boolean;
  error: string | null;
  lastUpdatedAt: number | null;
  retry: () => Promise<void>;
}

/**
 * App-wide foreground GPS state. One watcher feeds every screen.
 * Read it with `useLocationStore(selector)`; start it once with `startLocationTracking()`.
 */
export const useLocationStore = create<LocationState>()(() => ({
  permission: 'undetermined',
  coords: null,
  accuracy: null,
  isStale: false,
  isLoading: true,
  error: null,
  lastUpdatedAt: null,
  retry: async () => {
    await fetchInitialPosition();
  },
}));

const { setState, getState } = useLocationStore;

function applyFix(loc: Location.LocationObject) {
  const now = Date.now();
  setState({
    coords: {
      latitude: loc.coords.latitude,
      longitude: loc.coords.longitude,
      accuracy: loc.coords.accuracy,
      timestamp: now,
    },
    accuracy: loc.coords.accuracy,
    lastUpdatedAt: now,
    isStale: false,
    isLoading: false,
    error: null,
  });
}

/** Requests permission and takes one fix. Resolves to whether permission was granted. */
async function fetchInitialPosition(): Promise<boolean> {
  setState({ isLoading: true, error: null });
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      setState({ permission: 'denied', error: 'Location permission denied', isLoading: false });
      return false;
    }
    setState({ permission: 'granted' });
    applyFix(await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }));
    return true;
  } catch (err) {
    setState({
      error: err instanceof Error ? err.message : 'Failed to acquire GPS fix',
      isLoading: false,
    });
    return false;
  }
}

/**
 * Starts the single GPS watcher and staleness check. Returns a cleanup function.
 * Call once from the root layout.
 */
export function startLocationTracking(): () => void {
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
        }
      );
      if (active) subscription = sub;
      else sub.remove();
    } catch (err) {
      if (active) {
        setState({ error: err instanceof Error ? err.message : 'Location watcher failed' });
      }
    }
  })();

  const staleTimer = setInterval(() => {
    const { lastUpdatedAt, isStale } = getState();
    if (!lastUpdatedAt) return;
    const nextStale = Date.now() - lastUpdatedAt > STALE_THRESHOLD_MS;
    if (nextStale !== isStale) setState({ isStale: nextStale });
  }, STALE_CHECK_MS);

  return () => {
    active = false;
    subscription?.remove();
    clearInterval(staleTimer);
  };
}
