import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

interface HomeHeaderProps {
  isAuthenticated: boolean;
  avatarUri: string | null;
}

/** Home screen header: compact bar with the profile button when signed in, centered welcome otherwise. */
export function HomeHeader({ isAuthenticated, avatarUri }: HomeHeaderProps) {
  const router = useRouter();

  if (!isAuthenticated) {
    return (
      <View style={styles.header}>
        <View style={styles.logoBadge}>
          <Ionicons name="restaurant" size={26} color="#38BDF8" />
        </View>
        <Text style={styles.appTitle}>Food Service</Text>
        <Text style={styles.appSubtitle}>
          Sign in or create an account to access live food & location services
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.topBar}>
      <View style={styles.topBrand}>
        <View style={styles.logoBadgeSmall}>
          <Ionicons name="restaurant" size={20} color="#38BDF8" />
        </View>
        <View>
          <Text style={styles.topTitle}>Food Service</Text>
          <Text style={styles.topSubtitle}>Tap a role to launch the live map</Text>
        </View>
      </View>

      <Pressable
        onPress={() => router.push('/profile')}
        accessibilityLabel="Open profile"
        style={({ pressed }) => [styles.profileCircle, pressed && styles.profileCirclePressed]}>
        {avatarUri ? (
          <Image source={{ uri: avatarUri }} style={styles.profileImage} contentFit="cover" />
        ) : (
          <Ionicons name="person" size={22} color="#38BDF8" />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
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
});
