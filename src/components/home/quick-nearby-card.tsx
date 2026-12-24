import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { cardStyles } from '@/components/home/card-styles';
import { GlassCard } from '@/components/ui/glass';
import { RADIUS_OPTIONS_KM } from '@/stores/radius-store';
import type { FoodListing } from '@/types/food';

interface QuickNearbyCardProps {
  listings: FoodListing[];
  radiusKm: number;
  isLocating: boolean;
  onRadiusChange: (km: number) => void;
  onOpenListing: (listing: FoodListing) => void;
}

/** Short list of the closest active meals, with a radius picker. */
export function QuickNearbyCard({
  listings,
  radiusKm,
  isLocating,
  onRadiusChange,
  onOpenListing,
}: QuickNearbyCardProps) {
  return (
    <GlassCard>
      <View style={cardStyles.sectionHeaderRow}>
        <Text style={cardStyles.cardHeading}>Quick Nearby</Text>
        <View style={styles.radiusRow}>
          {RADIUS_OPTIONS_KM.map((km) => (
            <Pressable
              key={km}
              onPress={() => onRadiusChange(km)}
              style={[styles.radiusChip, radiusKm === km && styles.radiusChipActive]}>
              <Text style={styles.radiusText}>{km}k</Text>
            </Pressable>
          ))}
        </View>
      </View>
      {listings.length === 0 ? (
        <Text style={cardStyles.itemSub}>
          {isLocating
            ? 'Acquiring GPS to find nearby meals...'
            : `No active meals within ${radiusKm} km.`}
        </Text>
      ) : (
        <View style={styles.listStack}>
          {listings.map((item) => (
            <Pressable key={item.id} onPress={() => onOpenListing(item)} style={styles.nearbyRow}>
              <View style={styles.nearbyMeta}>
                <Text style={styles.nearbyTitle}>{item.title}</Text>
                <Text style={styles.nearbySub}>
                  {item.distanceKm !== undefined ? `${item.distanceKm.toFixed(2)} km` : 'nearby'}{' '}
                  • {item.remainingServings} left
                </Text>
              </View>
              <Ionicons name="navigate-outline" size={18} color="#38BDF8" />
            </Pressable>
          ))}
        </View>
      )}
    </GlassCard>
  );
}

const styles = StyleSheet.create({
  radiusRow: {
    flexDirection: 'row',
    gap: 6,
  },
  radiusChip: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  radiusChipActive: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(56,189,248,0.22)',
  },
  radiusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  listStack: {
    gap: 10,
  },
  nearbyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  nearbyMeta: {
    flex: 1,
    gap: 2,
  },
  nearbyTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  nearbySub: {
    fontSize: 12,
    color: '#94A3B8',
  },
});
