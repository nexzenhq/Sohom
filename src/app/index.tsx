import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { NoticeBanner } from '@/components/NoticeBanner';
import { GlassButton, GlassCard } from '@/components/ui/glass';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAppState } from '@/context/app-context';
import { RADIUS_OPTIONS_KM, useListings } from '@/hooks/useListings';
import { useLocationTracking } from '@/hooks/useLocationTracking';
import { FoodRole } from '@/types/food';

type AuthMode = 'signin' | 'register';

export default function HomeScreen() {
  const router = useRouter();
  const {
    isHydrating,
    isAuthenticated,
    username,
    avatarUri,
    role,
    notice,
    login,
    register,
    setRole,
    showNotice,
    dismissNotice,
  } = useAppState();

  const location = useLocationTracking();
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
  } = useListings({
    origin: location.coords,
    username,
    onNotice: showNotice,
  });

  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [inputUser, setInputUser] = useState('');
  const [inputPass, setInputPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  const nearbyMealCount = useMemo(
    () =>
      listings
        .filter((item) => item.status === 'active')
        .reduce((sum, item) => sum + item.remainingServings, 0),
    [listings]
  );

  const quickNearbyList = useMemo(
    () => listings.filter((item) => item.status === 'active').slice(0, 3),
    [listings]
  );

  const switchAuthMode = (nextMode: AuthMode) => {
    setAuthMode(nextMode);
    setErrorMsg(null);
    setConfirmPass('');
  };

  const handleAuthSubmit = async () => {
    if (isSubmitting) return;
    if (authMode === 'register' && inputPass !== confirmPass) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result =
        authMode === 'signin'
          ? await login(inputUser, inputPass)
          : await register(inputUser, inputPass);

      if (!result.ok) {
        setErrorMsg(result.error ?? 'Authentication failed.');
        return;
      }
      setErrorMsg(null);
      setInputPass('');
      setConfirmPass('');
      showNotice(
        'success',
        authMode === 'signin' ? 'Signed in successfully.' : 'Account created and signed in.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectRole = async (selectedRole: Exclude<FoodRole, null>) => {
    await setRole(selectedRole);
    router.push({ pathname: '/explore', params: { mode: selectedRole } });
  };

  return (
    <LinearGradient
      colors={['#090D16', '#101B2E', '#0B1320']}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={styles.root}>
      {/* Ambient background glow orbs for glass contrast */}
      <View pointerEvents="none" style={[styles.orb, styles.orbTop]} />
      <View pointerEvents="none" style={[styles.orb, styles.orbBottom]} />

      <SafeAreaView style={styles.safeArea}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.keyboardView}>
          <ScrollView
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}>
            <NoticeBanner notice={notice} onDismiss={dismissNotice} />

            {isAuthenticated ? (
              <View style={styles.topBar}>
                <View style={styles.topBrand}>
                  <View style={styles.logoBadgeSmall}>
                    <Ionicons name="restaurant" size={20} color="#38BDF8" />
                  </View>
                  <View>
                    <Text style={styles.topTitle}>Food Service</Text>
                    <Text style={styles.topSubtitle}>
                      Tap a role to launch the live map
                    </Text>
                  </View>
                </View>

                <Pressable
                  onPress={() => router.push('/profile')}
                  accessibilityLabel="Open profile"
                  style={({ pressed }) => [
                    styles.profileCircle,
                    pressed && styles.profileCirclePressed,
                  ]}>
                  {avatarUri ? (
                    <Image
                      source={{ uri: avatarUri }}
                      style={styles.profileImage}
                      contentFit="cover"
                    />
                  ) : (
                    <Ionicons name="person" size={22} color="#38BDF8" />
                  )}
                </Pressable>
              </View>
            ) : (
              <View style={styles.header}>
                <View style={styles.logoBadge}>
                  <Ionicons name="restaurant" size={26} color="#38BDF8" />
                </View>
                <Text style={styles.appTitle}>Food Service</Text>
                <Text style={styles.appSubtitle}>
                  Sign in or create an account to access live food & location services
                </Text>
              </View>
            )}

            {isHydrating ? (
              <GlassCard style={styles.authCard}>
                <View style={styles.btnRow}>
                  <ActivityIndicator size="small" color="#38BDF8" />
                  <Text style={styles.sectionHint}>Loading...</Text>
                </View>
              </GlassCard>
            ) : !isAuthenticated ? (
              <GlassCard style={styles.authCard}>
                <View style={styles.authToggleRow}>
                  <Pressable
                    onPress={() => switchAuthMode('signin')}
                    style={[
                      styles.authTab,
                      authMode === 'signin' && styles.authTabActive,
                    ]}>
                    <Text
                      style={[
                        styles.authTabText,
                        authMode === 'signin' && styles.authTabTextActive,
                      ]}>
                      Sign In
                    </Text>
                  </Pressable>
                  <Pressable
                    onPress={() => switchAuthMode('register')}
                    style={[
                      styles.authTab,
                      authMode === 'register' && styles.authTabActive,
                    ]}>
                    <Text
                      style={[
                        styles.authTabText,
                        authMode === 'register' && styles.authTabTextActive,
                      ]}>
                      Create Account
                    </Text>
                  </Pressable>
                </View>

                <Text style={styles.sectionTitle}>
                  {authMode === 'signin' ? 'Welcome Back' : 'Create Account'}
                </Text>
                <Text style={styles.sectionHint}>
                  {authMode === 'signin'
                    ? 'Enter your ID and password to continue'
                    : 'Choose a username and password (min 4 chars)'}
                </Text>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Username</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="person-outline" size={18} color="#94A3B8" />
                    <TextInput
                      value={inputUser}
                      onChangeText={(text) => {
                        setInputUser(text);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Enter username"
                      placeholderTextColor="#64748B"
                      autoCapitalize="none"
                      autoCorrect={false}
                      editable={!isSubmitting}
                      style={styles.input}
                    />
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.label}>Password</Text>
                  <View style={styles.inputWrap}>
                    <Ionicons name="lock-closed-outline" size={18} color="#94A3B8" />
                    <TextInput
                      value={inputPass}
                      onChangeText={(text) => {
                        setInputPass(text);
                        if (errorMsg) setErrorMsg(null);
                      }}
                      placeholder="Enter password"
                      placeholderTextColor="#64748B"
                      secureTextEntry={!showPassword}
                      keyboardType="default"
                      editable={!isSubmitting}
                      style={styles.input}
                    />
                    <Pressable onPress={() => setShowPassword((prev) => !prev)} hitSlop={8}>
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={18}
                        color="#94A3B8"
                      />
                    </Pressable>
                  </View>
                </View>

                {authMode === 'register' ? (
                  <View style={styles.fieldGroup}>
                    <Text style={styles.label}>Confirm Password</Text>
                    <View style={styles.inputWrap}>
                      <Ionicons name="checkmark-circle-outline" size={18} color="#94A3B8" />
                      <TextInput
                        value={confirmPass}
                        onChangeText={(text) => {
                          setConfirmPass(text);
                          if (errorMsg) setErrorMsg(null);
                        }}
                        placeholder="Re-enter password"
                        placeholderTextColor="#64748B"
                        secureTextEntry={!showPassword}
                        keyboardType="default"
                        editable={!isSubmitting}
                        style={styles.input}
                      />
                    </View>
                  </View>
                ) : null}

                {errorMsg ? (
                  <View style={styles.errorBanner}>
                    <Ionicons name="alert-circle" size={16} color="#FCA5A5" />
                    <Text style={styles.errorText}>{errorMsg}</Text>
                  </View>
                ) : null}

                <View style={styles.authActions}>
                  <GlassButton
                    onPress={handleAuthSubmit}
                    selected
                    accentColor="#38BDF8"
                    style={styles.primaryBtn}>
                    <View style={styles.btnRow}>
                      {isSubmitting ? (
                        <ActivityIndicator size="small" color="#F8FAFC" />
                      ) : (
                        <Ionicons
                          name={authMode === 'signin' ? 'log-in-outline' : 'person-add-outline'}
                          size={20}
                          color="#F8FAFC"
                        />
                      )}
                      <Text style={styles.primaryBtnText}>
                        {isSubmitting
                          ? authMode === 'signin'
                            ? 'Signing In...'
                            : 'Creating Account...'
                          : authMode === 'signin'
                            ? 'Sign In'
                            : 'Create Account'}
                      </Text>
                    </View>
                  </GlassButton>
                </View>
              </GlassCard>
            ) : (
              <View style={styles.dashboard}>
                {/* Live Summary Strip */}
                <GlassCard intensity={34}>
                  <View style={styles.summaryRow}>
                    <View style={styles.summaryItem}>
                      <Text style={styles.summaryValue}>{nearbyMealCount}</Text>
                      <Text style={styles.summaryLabel}>Nearby Meals</Text>
                    </View>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryItem}>
                      <Text style={styles.summaryValue}>
                        {activeBroadcast ? activeBroadcast.remainingServings : 0}
                      </Text>
                      <Text style={styles.summaryLabel}>Active Portions</Text>
                    </View>
                    <View style={styles.summaryDivider} />
                    <View style={styles.summaryItem}>
                      <Text style={styles.summaryValue}>{stats.servingsClaimed}</Text>
                      <Text style={styles.summaryLabel}>Claimed</Text>
                    </View>
                  </View>
                </GlassCard>

                <Text style={styles.choiceHeading}>Select Mode & Open Map</Text>

                <View style={styles.roleStack}>
                  <GlassButton
                    onPress={() => handleSelectRole('looking')}
                    selected={role === 'looking'}
                    accentColor="#38BDF8">
                    <View style={styles.roleContent}>
                      <View style={[styles.roleIconBox, { backgroundColor: 'rgba(56,189,248,0.2)' }]}>
                        <Ionicons name="search" size={24} color="#38BDF8" />
                      </View>
                      <View style={styles.roleTextCol}>
                        <Text style={styles.roleTitle}>Looking for Food</Text>
                        <Text style={styles.roleDesc}>
                          Discover nearby meals & open live map immediately
                        </Text>
                      </View>
                      <Ionicons
                        name={role === 'looking' ? 'checkmark-circle' : 'chevron-forward'}
                        size={22}
                        color={role === 'looking' ? '#38BDF8' : '#94A3B8'}
                      />
                    </View>
                  </GlassButton>

                  <GlassButton
                    onPress={() => handleSelectRole('serving')}
                    selected={role === 'serving'}
                    accentColor="#34D399">
                    <View style={styles.roleContent}>
                      <View style={[styles.roleIconBox, { backgroundColor: 'rgba(52,211,153,0.2)' }]}>
                        <Ionicons name="fast-food" size={24} color="#34D399" />
                      </View>
                      <View style={styles.roleTextCol}>
                        <Text style={styles.roleTitle}>Serving Food</Text>
                        <Text style={styles.roleDesc}>
                          Share available food & open live broadcast map
                        </Text>
                      </View>
                      <Ionicons
                        name={role === 'serving' ? 'checkmark-circle' : 'chevron-forward'}
                        size={22}
                        color={role === 'serving' ? '#34D399' : '#94A3B8'}
                      />
                    </View>
                  </GlassButton>
                </View>

                {/* Active Broadcast or Quick Nearby Drops */}
                {role === 'serving' || activeBroadcast ? (
                  <GlassCard>
                    <View style={styles.sectionHeaderRow}>
                      <Text style={styles.cardHeading}>Active Broadcast</Text>
                      {activeBroadcast ? (
                        <Text style={styles.badgeText}>{activeBroadcast.status.toUpperCase()}</Text>
                      ) : null}
                    </View>
                    {activeBroadcast ? (
                      <>
                        <Text style={styles.itemTitle}>{activeBroadcast.title}</Text>
                        <Text style={styles.itemSub}>
                          {activeBroadcast.remainingServings}/{activeBroadcast.servings} servings left
                        </Text>
                        <View style={styles.inlineActions}>
                          <Pressable
                            disabled={isBusy}
                            onPress={() =>
                              togglePauseBroadcast(
                                activeBroadcast.id,
                                activeBroadcast.status !== 'paused'
                              )
                            }
                            style={styles.pillBtn}>
                            <Text style={styles.pillBtnText}>
                              {activeBroadcast.status === 'paused' ? 'Resume' : 'Pause'}
                            </Text>
                          </Pressable>
                          <Pressable
                            disabled={isBusy}
                            onPress={() => extendBroadcast(activeBroadcast.id)}
                            style={styles.pillBtn}>
                            <Text style={styles.pillBtnText}>+30m Extend</Text>
                          </Pressable>
                          <Pressable
                            onPress={() =>
                              router.push({
                                pathname: '/explore',
                                params: { mode: 'serving', listingId: activeBroadcast.id },
                              })
                            }
                            style={[styles.pillBtn, styles.pillBtnAccent]}>
                            <Text style={styles.pillBtnText}>Edit →</Text>
                          </Pressable>
                        </View>
                      </>
                    ) : (
                      <Text style={styles.itemSub}>
                        No active broadcast yet. Tap Serving Food above to start on the map.
                      </Text>
                    )}
                  </GlassCard>
                ) : (
                  <GlassCard>
                    <View style={styles.sectionHeaderRow}>
                      <Text style={styles.cardHeading}>Quick Nearby</Text>
                      <View style={styles.radiusRow}>
                        {RADIUS_OPTIONS_KM.map((km) => (
                          <Pressable
                            key={km}
                            onPress={() => setRadiusKm(km)}
                            style={[
                              styles.radiusChip,
                              radiusKm === km && styles.radiusChipActive,
                            ]}>
                            <Text style={styles.radiusText}>{km}k</Text>
                          </Pressable>
                        ))}
                      </View>
                    </View>
                    {quickNearbyList.length === 0 ? (
                      <Text style={styles.itemSub}>
                        {location.isLoading
                          ? 'Acquiring GPS to find nearby meals...'
                          : `No active meals within ${radiusKm} km.`}
                      </Text>
                    ) : (
                      <View style={styles.listStack}>
                        {quickNearbyList.map((item) => (
                          <Pressable
                            key={item.id}
                            onPress={() =>
                              router.push({
                                pathname: '/explore',
                                params: { mode: 'looking', listingId: item.id },
                              })
                            }
                            style={styles.nearbyRow}>
                            <View style={styles.nearbyMeta}>
                              <Text style={styles.nearbyTitle}>{item.title}</Text>
                              <Text style={styles.nearbySub}>
                                {item.distanceKm !== undefined
                                  ? `${item.distanceKm.toFixed(2)} km`
                                  : 'nearby'}{' '}
                                • {item.remainingServings} left
                              </Text>
                            </View>
                            <Ionicons name="navigate-outline" size={18} color="#38BDF8" />
                          </Pressable>
                        ))}
                      </View>
                    )}
                  </GlassCard>
                )}

                {/* Recent Activity Feed */}
                <GlassCard intensity={30}>
                  <Text style={styles.cardHeading}>Recent Activity</Text>
                  {recentActivity.length === 0 ? (
                    <Text style={styles.itemSub}>
                      No recent actions yet. Claim a meal or start a broadcast to see updates.
                    </Text>
                  ) : (
                    <View style={styles.activityList}>
                      {recentActivity.map((entry) => (
                        <View key={entry.id} style={styles.activityRow}>
                          <Ionicons name="time-outline" size={14} color="#7DD3FC" />
                          <Text style={styles.activityText} numberOfLines={1}>
                            {entry.label}
                          </Text>
                          <Text style={styles.activityTime}>
                            {new Date(entry.timestamp).toLocaleTimeString([], {
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </Text>
                        </View>
                      ))}
                    </View>
                  )}
                </GlassCard>
              </View>
            )}
          </ScrollView>
        </KeyboardAvoidingView>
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
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: Spacing.three + 4,
    paddingTop: Spacing.three,
    paddingBottom: Spacing.four,
    justifyContent: 'center',
    gap: Spacing.three,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 4,
  },
  topBrand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logoBadgeSmall: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#F8FAFC',
    letterSpacing: -0.4,
  },
  topSubtitle: {
    fontSize: 12,
    color: '#94A3B8',
  },
  profileCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    overflow: 'hidden',
    backgroundColor: 'rgba(56, 189, 248, 0.18)',
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.6)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileCirclePressed: {
    opacity: 0.8,
    transform: [{ scale: 0.96 }],
  },
  profileImage: {
    width: '100%',
    height: '100%',
  },
  header: {
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  logoBadge: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: 'rgba(56, 189, 248, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  appTitle: {
    fontSize: 30,
    fontWeight: '700',
    color: '#F8FAFC',
    letterSpacing: -0.5,
  },
  appSubtitle: {
    fontSize: 14,
    color: '#94A3B8',
    textAlign: 'center',
    maxWidth: 320,
    lineHeight: 20,
  },
  authCard: {
    width: '100%',
  },
  authToggleRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 4,
    marginBottom: 16,
  },
  authTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  authTabActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.5)',
  },
  authTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
  },
  authTabTextActive: {
    color: '#F8FAFC',
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 4,
  },
  sectionHint: {
    fontSize: 13,
    color: '#94A3B8',
    marginBottom: 18,
  },
  fieldGroup: {
    marginBottom: 14,
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 13 : 8,
  },
  input: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 15,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.45)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  errorText: {
    color: '#FECACA',
    fontSize: 13,
    flex: 1,
  },
  authActions: {
    gap: 12,
    marginTop: 6,
  },
  primaryBtn: {
    width: '100%',
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  primaryBtnText: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
  },
  dashboard: {
    gap: 14,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  summaryItem: {
    alignItems: 'center',
    gap: 2,
  },
  summaryValue: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  summaryLabel: {
    fontSize: 11,
    color: '#94A3B8',
  },
  summaryDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.14)',
  },
  choiceHeading: {
    fontSize: 16,
    fontWeight: '700',
    color: '#E2E8F0',
    marginTop: 2,
    marginLeft: 4,
  },
  roleStack: {
    gap: 12,
  },
  roleContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  roleIconBox: {
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleTextCol: {
    flex: 1,
    gap: 3,
  },
  roleTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  roleDesc: {
    fontSize: 13,
    color: '#CBD5E1',
    lineHeight: 18,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  cardHeading: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 6,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#34D399',
  },
  itemTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  itemSub: {
    fontSize: 13,
    color: '#94A3B8',
    lineHeight: 18,
  },
  inlineActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  pillBtn: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.22)',
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  pillBtnAccent: {
    borderColor: '#34D399',
    backgroundColor: 'rgba(52,211,153,0.2)',
  },
  pillBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F8FAFC',
  },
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
  activityList: {
    gap: 8,
    marginTop: 2,
  },
  activityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  activityText: {
    flex: 1,
    fontSize: 13,
    color: '#CBD5E1',
  },
  activityTime: {
    fontSize: 11,
    color: '#64748B',
  },
});
