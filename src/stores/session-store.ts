import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { storage } from "@/services/storage";
import { usePreferencesStore } from "@/stores/preferences-store";
import type { AuthError, AuthSession, FoodRole } from "@/types/food";

/**
 * Demo admin login, read from `.env` (see `.env.example`). Dev builds only.
 * EXPO_PUBLIC_ values are inlined into the JS bundle as plain text, so the
 * `__DEV__` gate is what keeps them out: production builds minify this branch away.
 * Admin login is also disabled when either value is unset.
 */
const ADMIN_USERNAME = __DEV__
	? process.env.EXPO_PUBLIC_ADMIN_USERNAME?.trim().toLowerCase() || null
	: null;
const ADMIN_PASSWORD = __DEV__ ? process.env.EXPO_PUBLIC_ADMIN_PASSWORD || null : null;

type AuthResult = { ok: true } | { ok: false; error: AuthError };

interface SessionState {
	/** False until the saved session has been restored and checked. */
	hasHydrated: boolean;
	session: AuthSession | null;
	role: FoodRole;
	/** Avatar URIs keyed by lowercase username. Kept across sign-outs. */
	avatars: Record<string, string>;
	login: (username: string, password: string) => Promise<AuthResult>;
	register: (username: string, password: string) => Promise<AuthResult>;
	logout: () => void;
	setRole: (role: FoodRole) => void;
	setAvatarUri: (uri: string | null) => void;
}

const isKnownUser = async (username: string) => {
	const normalized = username.toLowerCase();
	if (normalized === ADMIN_USERNAME) return true;
	const accounts = await storage.getAccounts();
	return accounts.some((acc) => acc.username.toLowerCase() === normalized);
};

const waitForPreferences = () =>
	new Promise<void>((resolve) => {
		if (usePreferencesStore.persist.hasHydrated()) return resolve();
		usePreferencesStore.persist.onFinishHydration(() => resolve());
	});

/**
 * Signed-in user, current role and avatars. Persisted to AsyncStorage.
 * Accounts themselves live in `storage` (the mock backend).
 */
export const useSessionStore = create<SessionState>()(
	persist(
		(set, get) => {
			const signIn = (username: string) => {
				set({ session: { username, signedInAt: Date.now() } });
				const { defaultRole } = usePreferencesStore.getState();
				if (defaultRole) set({ role: defaultRole });
			};

			return {
				hasHydrated: false,
				session: null,
				role: null,
				avatars: {},

				login: async (rawUsername, rawPassword) => {
					const normalized = rawUsername.trim().toLowerCase();
					const password = rawPassword.trim();
					if (!normalized || !password) {
						return { ok: false, error: "missingFields" };
					}

					const isAdmin =
						ADMIN_USERNAME !== null &&
						normalized === ADMIN_USERNAME &&
						password === ADMIN_PASSWORD;
					if (isAdmin) {
						signIn(ADMIN_USERNAME);
						return { ok: true };
					}

					const accounts = await storage.getAccounts();
					const matched = accounts.find(
						(acc) =>
							acc.username.toLowerCase() === normalized && acc.password === password,
					);
					if (!matched) return { ok: false, error: "invalidCredentials" };
					signIn(matched.username);
					return { ok: true };
				},

				register: async (rawUsername, rawPassword) => {
					const username = rawUsername.trim();
					const normalized = username.toLowerCase();
					const password = rawPassword.trim();
					if (!username || !password) {
						return { ok: false, error: "missingFields" };
					}
					if (username.length < 3) {
						return { ok: false, error: "usernameTooShort" };
					}
					if (password.length < 4) {
						return { ok: false, error: "passwordTooShort" };
					}
					if (normalized === ADMIN_USERNAME) {
						return { ok: false, error: "usernameReserved" };
					}

					const accounts = await storage.getAccounts();
					if (accounts.some((acc) => acc.username.toLowerCase() === normalized)) {
						return { ok: false, error: "usernameTaken" };
					}

					await storage.saveAccount({ username, password, createdAt: Date.now() });
					signIn(username);
					return { ok: true };
				},

				logout: () => set({ session: null, role: null }),

				setRole: (role) => set({ role }),

				setAvatarUri: (uri) => {
					const username = get().session?.username.toLowerCase();
					if (!username) return;
					const avatars = { ...get().avatars };
					if (uri) avatars[username] = uri;
					else delete avatars[username];
					set({ avatars });
				},
			};
		},
		{
			name: "@food_service/session_store",
			storage: createJSONStorage(() => AsyncStorage),
			partialize: ({ session, role, avatars }) => ({ session, role, avatars }),
			// Drop a restored session whose user no longer exists (account removed or
			// admin disabled in .env). A kept session with no role starts in the default role.
			onRehydrateStorage: () => async (state) => {
				const session = state?.session;
				if (session && !(await isKnownUser(session.username))) {
					useSessionStore.setState({ session: null, role: null });
				} else if (session && state.role === null) {
					await waitForPreferences();
					useSessionStore.setState({ role: usePreferencesStore.getState().defaultRole });
				}
				useSessionStore.setState({ hasHydrated: true });
			},
		},
	),
);

export const selectUsername = (state: SessionState) => state.session?.username ?? null;

export const selectAvatarUri = (state: SessionState) => {
	const username = state.session?.username.toLowerCase();
	return username ? (state.avatars[username] ?? null) : null;
};
