import * as Location from 'expo-location';
import { useCallback, useEffect, useState } from 'react';

import { GeoPoint } from '@/types/food';

export type LocationPermissionState = 'undetermined' | 'granted' | 'denied';

const STALE_THRESHOLD_MS = 20_000;

export interface LocationTrackingState {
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
 * Tracks foreground device GPS with permission handling, staleness detection, and cleanup.
 */
export function useLocationTracking(): LocationTrackingState {
  const [permission, setPermission] = useState<LocationPermissionState>('undetermined');
  const [coords, setCoords] = useState<GeoPoint | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<number | null>(null);
  const [isStale, setIsStale] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchInitialPosition = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setPermission('denied');
        setError('Location permission denied');
        setIsLoading(false);
        return false;
      }

      setPermission('granted');
      const current = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      const now = Date.now();
      setCoords({
        latitude: current.coords.latitude,
        longitude: current.coords.longitude,
        accuracy: current.coords.accuracy,
        timestamp: now,
      });
      setLastUpdatedAt(now);
      setIsStale(false);
      setIsLoading(false);
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to acquire GPS fix');
      setIsLoading(false);
      return false;
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    let subscription: Location.LocationSubscription | null = null;

    (async () => {
      const granted = await fetchInitialPosition();
      if (!granted || !mounted) return;

      try {
        subscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.High,
            timeInterval: 3000,
            distanceInterval: 5,
          },
          (loc) => {
            if (!mounted) return;
            const now = Date.now();
            setCoords({
              latitude: loc.coords.latitude,
              longitude: loc.coords.longitude,
              accuracy: loc.coords.accuracy,
              timestamp: now,
            });
            setLastUpdatedAt(now);
            setIsStale(false);
            setError(null);
          }
        );
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : 'Location watcher failed');
        }
      }
    })();

    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, [fetchInitialPosition]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (!lastUpdatedAt) return;
      setIsStale(Date.now() - lastUpdatedAt > STALE_THRESHOLD_MS);
    }, 5000);

    return () => clearInterval(timer);
  }, [lastUpdatedAt]);

  return {
    permission,
    coords,
    accuracy: coords?.accuracy ?? null,
    isStale,
    isLoading,
    error,
    lastUpdatedAt,
    retry: async () => {
      await fetchInitialPosition();
    },
  };
}
