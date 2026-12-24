import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { NoticeBanner } from '@/components/NoticeBanner';
import { GlassCard } from '@/components/ui/glass';
import { useAppState } from '@/context/app-context';
import { RADIUS_OPTIONS_KM, useListings } from '@/hooks/useListings';
import { useLocationTracking } from '@/hooks/useLocationTracking';

export interface LiveMapViewProps {
  initialListingId?: string;
  initialMode?: string;
}

export function LiveMapView({ initialMode }: LiveMapViewProps) {
  const { role, username, notice, showNotice, dismissNotice } = useAppState();
  const activeRole =
    initialMode === 'looking' || initialMode === 'serving' ? initialMode : role;
  const location = useLocationTracking();
  const { listings, radiusKm, setRadiusKm } = useListings({
    origin: location.coords,
    username,
    onNotice: showNotice,
  });

  const lat = location.coords?.latitude ?? 23.8103;
  const lng = location.coords?.longitude ?? 90.4125;
  const osmUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - 0.01},${lat - 0.01},${lng + 0.01},${lat + 0.01}&layer=mapnik&marker=${lat},${lng}`;

  return (
    <LinearGradient colors={['#090D16', '#101B2E']} style={styles.container}>
      <NoticeBanner notice={notice} onDismiss={dismissNotice} />
      <View style={styles.mapFrame}>
        <iframe
          title="OpenStreetMap Live Location"
          src={osmUrl}
          style={{ width: '100%', height: '100%', border: 0 }}
        />
      </View>
      <GlassCard style={styles.card}>
        <View style={styles.row}>
          <Ionicons name="map" size={20} color="#38BDF8" />
          <Text style={styles.title}>OpenStreetMap Live Location</Text>
        </View>
        <Text style={styles.desc}>
          {location.permission === 'denied'
            ? 'Location permission denied in browser.'
            : location.isLoading
              ? 'Checking browser geolocation...'
              : 'OpenStreetMap live location active'}
        </Text>
        {location.coords ? (
          <Text style={styles.coords}>
            Lat: {location.coords.latitude.toFixed(5)} • Lng: {location.coords.longitude.toFixed(5)}
          </Text>
        ) : null}
        <View style={styles.radiusRow}>
          {RADIUS_OPTIONS_KM.map((km) => (
            <Pressable
              key={km}
              onPress={() => setRadiusKm(km)}
              style={[styles.radiusChip, radiusKm === km && styles.radiusChipActive]}>
              <Text style={styles.radiusText}>
                {km} km ({listings.length})
              </Text>
            </Pressable>
          ))}
        </View>
        {activeRole ? (
          <Text style={styles.role}>
            Active Mode: {activeRole === 'serving' ? 'Serving Food' : 'Looking for Food'}
          </Text>
        ) : null}
      </GlassCard>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 16,
    gap: 12,
  },
  mapFrame: {
    flex: 1,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  card: {
    width: '100%',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  desc: {
    fontSize: 13,
    color: '#94A3B8',
    marginBottom: 6,
  },
  coords: {
    fontSize: 13,
    color: '#38BDF8',
    fontWeight: '600',
    marginBottom: 8,
  },
  radiusRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 6,
  },
  radiusChip: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  radiusChipActive: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(56,189,248,0.22)',
  },
  radiusText: {
    fontSize: 12,
    color: '#F8FAFC',
    fontWeight: '600',
  },
  role: {
    marginTop: 4,
    fontSize: 13,
    color: '#34D399',
    fontWeight: '600',
  },
});
