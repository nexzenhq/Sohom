import { LinearGradient } from 'expo-linear-gradient';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AuthCard, AuthLoadingCard } from '@/components/home/auth-card';
import { Dashboard } from '@/components/home/dashboard';
import { HomeHeader } from '@/components/home/home-header';
import { NoticeBanner } from '@/components/NoticeBanner';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useAppState } from '@/context/app-context';

/** Home screen: shows the auth form when signed out and the dashboard when signed in. */
export default function HomeScreen() {
  const { isHydrating, isAuthenticated, avatarUri, notice, dismissNotice } = useAppState();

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
            <HomeHeader isAuthenticated={isAuthenticated} avatarUri={avatarUri} />

            {isHydrating ? <AuthLoadingCard /> : isAuthenticated ? <Dashboard /> : <AuthCard />}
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
});
