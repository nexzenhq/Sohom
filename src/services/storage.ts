import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  AuthSession,
  FoodListing,
  FoodRole,
  QueuedMutation,
  UserAccount,
  UserPreferences,
} from '@/types/food';

const KEYS = {
  session: '@food_service/session',
  role: '@food_service/role',
  listings: '@food_service/listings',
  mutations: '@food_service/queued_mutations',
  radiusKm: '@food_service/radius_km',
  preferences: '@food_service/preferences',
  accounts: '@food_service/accounts',
  avatars: '@food_service/avatars',
} as const;

export const DEFAULT_PREFERENCES: UserPreferences = {
  defaultRole: null,
  preferredRadiusKm: 5,
  notificationsEnabled: true,
  devPerfMonitorEnabled: false,
};

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function writeJson<T>(key: string, value: T): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Non-fatal: persistence failure should not crash the UI.
  }
}

export const storage = {
  getSession: () => readJson<AuthSession | null>(KEYS.session, null),
  setSession: (session: AuthSession) => writeJson(KEYS.session, session),
  clearSession: async () => {
    try {
      await AsyncStorage.multiRemove([KEYS.session, KEYS.role]);
    } catch {
      // Ignore storage errors on sign-out.
    }
  },

  getRole: () => readJson<FoodRole>(KEYS.role, null),
  setRole: (role: FoodRole) => writeJson(KEYS.role, role),

  getListings: () => readJson<FoodListing[]>(KEYS.listings, []),
  setListings: (listings: FoodListing[]) => writeJson(KEYS.listings, listings),

  getQueuedMutations: () => readJson<QueuedMutation[]>(KEYS.mutations, []),
  enqueueMutation: async (mutation: QueuedMutation) => {
    const current = await readJson<QueuedMutation[]>(KEYS.mutations, []);
    await writeJson(KEYS.mutations, [...current, mutation]);
  },
  clearQueuedMutations: () => writeJson(KEYS.mutations, []),

  getRadiusKm: () => readJson<number>(KEYS.radiusKm, 5),
  setRadiusKm: (radiusKm: number) => writeJson(KEYS.radiusKm, radiusKm),

  getPreferences: async (): Promise<UserPreferences> => {
    const saved = await readJson<Partial<UserPreferences>>(KEYS.preferences, {});
    return { ...DEFAULT_PREFERENCES, ...saved };
  },
  setPreferences: (prefs: UserPreferences) => writeJson(KEYS.preferences, prefs),

  clearCachedListingsData: async () => {
    try {
      await AsyncStorage.multiRemove([KEYS.listings, KEYS.mutations]);
    } catch {
      // Ignore storage errors on cache reset.
    }
  },

  getAccounts: () => readJson<UserAccount[]>(KEYS.accounts, []),
  saveAccount: async (account: UserAccount) => {
    const current = await readJson<UserAccount[]>(KEYS.accounts, []);
    const filtered = current.filter(
      (a) => a.username.toLowerCase() !== account.username.toLowerCase()
    );
    await writeJson(KEYS.accounts, [...filtered, account]);
  },

  getAvatarUri: async (username: string): Promise<string | null> => {
    const map = await readJson<Record<string, string>>(KEYS.avatars, {});
    return map[username.toLowerCase()] ?? null;
  },
  setAvatarUri: async (username: string, uri: string | null) => {
    const map = await readJson<Record<string, string>>(KEYS.avatars, {});
    const key = username.toLowerCase();
    if (uri) {
      map[key] = uri;
    } else {
      delete map[key];
    }
    await writeJson(KEYS.avatars, map);
  },
};
