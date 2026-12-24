import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { LinearGradient } from 'expo-linear-gradient';
import { Href, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback } from 'react';
import { Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NoticeBanner } from '@/components/NoticeBanner';
import { GlassButton, GlassCard } from '@/components/ui/glass';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAppState } from '@/context/app-context';
import { RADIUS_OPTIONS_KM, useListings } from '@/hooks/useListings';
import { useLocationTracking } from '@/hooks/useLocationTracking';
import { FoodRole } from '@/types/food';

export default function ProfileScreen() {
  const router = useRouter();
  const {
    isAuthenticated,
    username,
    avatarUri,
    role,
    preferences,
    notice,
    logout,
    setAvatarUri,
    updatePreferences,
    showNotice,
    dismissNotice,
  } = useAppState();

  const location = useLocationTracking();
  const { stats, isBusy, refresh, resetDemoListings } = useListings({
    origin: location.coords,
    username,
    onNotice: showNotice,
  });

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  const handlePickPhoto = async () => {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      showNotice('warning', 'Photo library permission is required to upload a profile picture.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]?.uri) {
      await setAvatarUri(result.assets[0].uri);
      showNotice('success', 'Profile picture updated.');
    }
  };

  const handleRemovePhoto = async () => {
    await setAvatarUri(null);
    showNotice('info', 'Profile picture removed.');
  };

  const handleDefaultRole = async (nextRole: FoodRole) => {
    await updatePreferences({ defaultRole: nextRole });
    showNotice('info', 'Default role preference saved.');
  };

  const handlePreferredRadius = async (km: number) => {
    await updatePreferences({ preferredRadiusKm: km });
    showNotice('info', `Preferred search radius set to ${km} km.`);
  };

  const handleSignOut = async () => {
    await logout();
    router.replace('/' as Href);
  };

  return (
    <LinearGradient
      colors={['#090D16', '#101B2E', '#0B1320']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.root}>
      <View pointerEvents="none" style={[styles.orb, styles.orbTop]} />
      <View pointerEvents="none" style={[styles.orb, styles.orbBottom]} />

      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <NoticeBanner notice={notice} onDismiss={dismissNotice} />

          <View style={styles.headerRow}>
            <Pressable
              onPress={() => router.back()}
              hitSlop={8}
              style={styles.backButton}>
              <Ionicons name="chevron-back" size={22} color="#F8FAFC" />
            </Pressable>
            <Text style={styles.screenTitle}>Profile</Text>
          </View>

          {!isAuthenticated ? (
            <GlassCard>
              <Text style={styles.cardTitle}>Not Signed In</Text>
              <Text style={styles.cardSub}>
                Sign in on the Home screen to manage your profile, photo, and preferences.
              </Text>
              <GlassButton onPress={() => router.replace('/' as Href)} selected accentColor="#38BDF8">
                <View style={styles.btnRow}>
                  <Ionicons name="log-in-outline" size={18} color="#F8FAFC" />
                  <Text style={styles.btnText}>Go to Login</Text>
                </View>
              </GlassButton>
            </GlassCard>
          ) : (
            <>
              {/* User Info, Signed-in Banner & Profile Picture Upload */}
              <GlassCard>
                <View style={styles.profileHeader}>
                  <Pressable onPress={handlePickPhoto} style={styles.avatar}>
                    {avatarUri ? (
                      <Image
                        source={{ uri: avatarUri }}
                        style={styles.avatarImage}
                        contentFit="cover"
                      />
                    ) : (
                      <Ionicons name="person" size={30} color="#38BDF8" />
                    )}
                    <View style={styles.cameraBadge}>
                      <Ionicons name="camera" size={12} color="#F8FAFC" />
                    </View>
                  </Pressable>

                  <View style={styles.profileMeta}>
                    <Text style={styles.signedInLabel}>Signed in as</Text>
                    <Text style={styles.username}>{username}</Text>
                    <View style={styles.roleBadge}>
                      <Text style={styles.roleBadgeText}>
                        {role === 'serving'
                          ? 'Serving Food'
                          : role === 'looking'
                            ? 'Looking for Food'
                            : 'No Active Role'}
                      </Text>
                    </View>
                  </View>
                </View>

                <View style={styles.photoActions}>
                  <Pressable onPress={handlePickPhoto} style={styles.photoChip}>
                    <Ionicons name="image-outline" size={15} color="#38BDF8" />
                    <Text style={styles.photoChipText}>
                      {avatarUri ? 'Change Profile Photo' : 'Upload Profile Photo'}
                    </Text>
                  </Pressable>
                  {avatarUri ? (
                    <Pressable onPress={handleRemovePhoto} style={styles.photoRemoveChip}>
                      <Text style={styles.photoRemoveText}>Remove</Text>
                    </Pressable>
                  ) : null}
                </View>

                <View style={styles.statsRow}>
                  <View style={styles.statBox}>
                    <Text style={styles.statValue}>{stats.mealsShared}</Text>
                    <Text style={styles.statLabel}>Meals Shared</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statBox}>
                    <Text style={styles.statValue}>{stats.servingsClaimed}</Text>
                    <Text style={styles.statLabel}>Servings Claimed</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statBox}>
                    <Text style={styles.statValue}>{stats.activeBroadcasts}</Text>
                    <Text style={styles.statLabel}>Active Drops</Text>
                  </View>
                </View>
              </GlassCard>

              {/* Editable Preferences */}
              <GlassCard>
                <Text style={styles.cardTitle}>Preferences</Text>

                <Text style={styles.prefLabel}>Default Role</Text>
                <View style={styles.chipRow}>
                  {(
                    [
                      { key: null, label: 'None' },
                      { key: 'looking', label: 'Looking' },
                      { key: 'serving', label: 'Serving' },
                    ] as const
                  ).map((opt) => (
                    <Pressable
                      key={String(opt.key)}
                      onPress={() => handleDefaultRole(opt.key)}
                      style={[
                        styles.chip,
                        preferences.defaultRole === opt.key && styles.chipActive,
                      ]}>
                      <Text style={styles.chipText}>{opt.label}</Text>
                    </Pressable>
                  ))}
                </View>

                <Text style={styles.prefLabel}>Preferred Search Radius</Text>
                <View style={styles.chipRow}>
                  {RADIUS_OPTIONS_KM.map((km) => (
                    <Pressable
                      key={km}
                      onPress={() => handlePreferredRadius(km)}
                      style={[
                        styles.chip,
                        preferences.preferredRadiusKm === km && styles.chipActive,
                      ]}>
                      <Text style={styles.chipText}>{km} km</Text>
                    </Pressable>
                  ))}
                </View>

                <View style={styles.switchRow}>
                  <View style={styles.switchMeta}>
                    <Text style={styles.switchTitle}>In-App Notices</Text>
                    <Text style={styles.switchSub}>Show non-blocking action banners</Text>
                  </View>
                  <Switch
                    value={preferences.notificationsEnabled}
                    onValueChange={(val) => updatePreferences({ notificationsEnabled: val })}
                    trackColor={{ false: '#334155', true: '#38BDF8' }}
                    thumbColor="#F8FAFC"
                  />
                </View>
              </GlassCard>

              {/* Account & Dev Actions */}
              <GlassCard>
                <Text style={styles.cardTitle}>Account & Storage</Text>

                {__DEV__ ? (
                  <View style={styles.switchRow}>
                    <View style={styles.switchMeta}>
                      <Text style={styles.switchTitle}>Perf Monitor (DEV)</Text>
                      <Text style={styles.switchSub}>Show WebView sync overlay on map</Text>
                    </View>
                    <Switch
                      value={preferences.devPerfMonitorEnabled}
                      onValueChange={(val) =>
                        updatePreferences({ devPerfMonitorEnabled: val })
                      }
                      trackColor={{ false: '#334155', true: '#FBBF24' }}
                      thumbColor="#F8FAFC"
                    />
                  </View>
                ) : null}

                <View style={styles.actionsStack}>
                  <GlassButton
                    onPress={() => {
                      if (!isBusy) resetDemoListings();
                    }}
                    accentColor="#38BDF8">
                    <View style={styles.btnRow}>
                      <Ionicons name="refresh-outline" size={18} color="#F8FAFC" />
                      <Text style={styles.btnText}>Clear Cache / Reset Demo Listings</Text>
                    </View>
                  </GlassButton>

                  <GlassButton onPress={handleSignOut} accentColor="#F87171">
                    <View style={styles.btnRow}>
                      <Ionicons name="log-out-outline" size={18} color="#FCA5A5" />
                      <Text style={[styles.btnText, { color: '#FCA5A5' }]}>Sign Out</Text>
                    </View>
                  </GlassButton>
                </View>
              </GlassCard>
            </>
          )}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  orb: {
    position: 'absolute',
    borderRadius: 999,
  },
  orbTop: {
    width: 280,
    height: 280,
    top: -60,
    right: -80,
    backgroundColor: 'rgba(56, 189, 248, 0.22)',
  },
  orbBottom: {
    width: 300,
    height: 300,
    bottom: 40,
    left: -100,
    backgroundColor: 'rgba(52, 211, 153, 0.16)',
  },
  safeArea: {
    flex: 1,
    alignSelf: 'center',
    width: '100%',
    maxWidth: MaxContentWidth,
  },
  scrollContent: {
    paddingHorizontal: Spacing.three + 4,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
    gap: 14,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 4,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenTitle: {
    fontSize: 26,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 10,
  },
  cardSub: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 18,
    marginBottom: 14,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 12,
  },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: 'rgba(56,189,248,0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(56,189,248,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    borderRadius: 34,
  },
  cameraBadge: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileMeta: {
    flex: 1,
    gap: 3,
  },
  signedInLabel: {
    fontSize: 12,
    color: '#94A3B8',
  },
  username: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  roleBadge: {
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: 'rgba(52,211,153,0.45)',
    backgroundColor: 'rgba(52,211,153,0.16)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 2,
  },
  roleBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  photoActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  photoChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: 'rgba(56,189,248,0.45)',
    backgroundColor: 'rgba(56,189,248,0.14)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  photoChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#E0F2FE',
  },
  photoRemoveChip: {
    borderWidth: 1,
    borderColor: 'rgba(248,113,113,0.4)',
    backgroundColor: 'rgba(248,113,113,0.12)',
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  photoRemoveText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FCA5A5',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  statBox: {
    alignItems: 'center',
    gap: 2,
  },
  statValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  statLabel: {
    fontSize: 11,
    color: '#94A3B8',
  },
  statDivider: {
    width: 1,
    height: 26,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  prefLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#CBD5E1',
    marginBottom: 8,
    marginTop: 4,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  chip: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(56,189,248,0.22)',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingVertical: 8,
  },
  switchMeta: {
    flex: 1,
    gap: 2,
  },
  switchTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  switchSub: {
    fontSize: 12,
    color: '#94A3B8',
  },
  actionsStack: {
    gap: 10,
    marginTop: 8,
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
});
