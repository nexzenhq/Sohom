import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { ActiveBroadcastCard } from '@/components/home/active-broadcast-card';
import { QuickNearbyCard } from '@/components/home/quick-nearby-card';
import { RecentActivityCard } from '@/components/home/recent-activity-card';
import { RolePicker } from '@/components/home/role-picker';
import { SummaryStrip } from '@/components/home/summary-strip';
import { useAppState } from '@/context/app-context';
import { useListings } from '@/hooks/useListings';
import { useLocationStore } from '@/stores/location-store';
import type { Role } from '@/types/food';

/** Signed-in home view. Wires listings, location and navigation into the presentational cards. */
export function Dashboard() {
  const router = useRouter();
  const { role, setRole } = useAppState();
  const isLocating = useLocationStore((s) => s.isLoading);
  const {
    listings,
    activeBroadcast,
    stats,
    recentActivity,
    radiusKm,
    isBusy,
    refresh,
    setRadiusKm,
    extendBroadcast,
    togglePauseBroadcast,
  } = useListings();

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  const activeListings = useMemo(() => listings.filter((item) => item.status === 'active'), [listings]);
  const nearbyMealCount = activeListings.reduce((sum, item) => sum + item.remainingServings, 0);

  const openMap = (mode: Role, listingId?: string) =>
    router.push({ pathname: '/explore', params: listingId ? { mode, listingId } : { mode } });

  const handleSelectRole = async (selectedRole: Role) => {
    await setRole(selectedRole);
    openMap(selectedRole);
  };

  return (
    <View style={styles.dashboard}>
      <SummaryStrip
        nearbyMeals={nearbyMealCount}
        activePortions={activeBroadcast?.remainingServings ?? 0}
        claimed={stats.servingsClaimed}
      />

      <Text style={styles.choiceHeading}>Select Mode & Open Map</Text>
      <RolePicker role={role} onSelect={handleSelectRole} />

      {role === 'serving' || activeBroadcast ? (
        <ActiveBroadcastCard
          broadcast={activeBroadcast}
          isBusy={isBusy}
          onTogglePause={(b) => togglePauseBroadcast(b.id, b.status !== 'paused')}
          onExtend={(b) => extendBroadcast(b.id)}
          onEdit={(b) => openMap('serving', b.id)}
        />
      ) : (
        <QuickNearbyCard
          listings={activeListings.slice(0, 3)}
          radiusKm={radiusKm}
          isLocating={isLocating}
          onRadiusChange={setRadiusKm}
          onOpenListing={(item) => openMap('looking', item.id)}
        />
      )}

      <RecentActivityCard entries={recentActivity} />
    </View>
  );
}

const styles = StyleSheet.create({
  dashboard: {
    gap: 14,
  },
  choiceHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#E2E8F0',
    marginTop: 2,
    marginLeft: 4,
  },
});
