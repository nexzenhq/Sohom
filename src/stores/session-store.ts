import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import {
	ApiError,
	apiRequest,
	getAuthToken,
	isRemoteApiEnabled,
	resolveAssetUrl,
	setAuthToken,
	uploadAvatarFile,
} from "@/services/api";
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

export interface RegisterInput {
	username: string;
	password: string;
	email?: string;
	phone?: string;
}

export interface UpdateContactInput {
	email?: string;
	phone?: string;
}

interface RemoteAuthUser {
	username: string;
	email: string | null;
	phone: string | null;
	createdAt: number;
	avatarUrl: string | null;
	isAdmin?: boolean;
}

type AuthResult = { ok: true } | { ok: false; error: AuthError };

interface SessionState {
	/** False until the saved session has been restored and checked. */
	hasHydrated: boolean;
	session: AuthSession | null;
	role: FoodRole;
	/** Avatar URIs keyed by lowercase username. Kept across sign-outs. */
	avatars: Record<string, string>;
	/** Admin-only switch from the side menu to show console and inline moderation tools. */
	adminModeEnabled: boolean;
	login: (identifier: string, password: string) => Promise<AuthResult>;
	register: (input: RegisterInput) => Promise<AuthResult>;
	updateContact: (input: UpdateContactInput) => Promise<AuthResult>;
	logout: () => void;
	setRole: (role: FoodRole) => void;
	setAdminModeEnabled: (enabled: boolean) => void;
	setAvatarUri: (uri: string | null) => void;
	uploadAvatar: (localUri: string) => Promise<boolean>;
	removeAvatar: () => Promise<boolean>;
}

const KNOWN_AUTH_ERRORS = new Set<AuthError>([
	"missingFields",
	"invalidCredentials",
	"usernameTooShort",
	"passwordTooShort",
	"usernameReserved",
	"usernameTaken",
	"contactRequired",
	"invalidEmail",
	"invalidPhone",
	"emailTaken",
	"phoneTaken",
	"networkError",
]);

const toAuthError = (error: unknown): AuthError => {
	if (error instanceof ApiError && KNOWN_AUTH_ERRORS.has(error.code as AuthError)) {
		return error.code as AuthError;
	}
	return "networkError";
};

const normalizeEmailLocal = (
	raw?: string,
): { ok: true; value: string | null } | { ok: false } => {
	const s = raw?.trim().toLowerCase() ?? "";
	if (!s) return { ok: true, value: null };
	if (s.length > 160 || /\s/.test(s)) return { ok: false };
	const parts = s.split("@");
	if (parts.length !== 2 || !parts[0] || !parts[1] || !parts[1].includes(".")) {
		return { ok: false };
	}
	const dot = parts[1].lastIndexOf(".");
	if (dot <= 0 || parts[1].length - dot - 1 < 2) return { ok: false };
	return { ok: true, value: s };
};

const normalizePhoneLocal = (
	raw?: string,
): { ok: true; value: string | null } | { ok: false } => {
	const s = raw?.trim() ?? "";
	if (!s) return { ok: true, value: null };
	if (/[^0-9+\s\-().]/.test(s)) return { ok: false };
	const digits = s.replace(/\D/g, "");
	if (digits.length < 8 || digits.length > 15) return { ok: false };
	const hasPlus = s.startsWith("+");
	if (!hasPlus && digits.length === 11 && digits.startsWith("01")) {
		return { ok: true, value: `+880${digits.slice(1)}` };
	}
	return { ok: true, value: `+${digits}` };
};

const isKnownLocalUser = async (username: string) => {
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
 * Uses the Raspberry Pi Rust API when `EXPO_PUBLIC_API_URL` is set, else local mock storage.
 */
export const useSessionStore = create<SessionState>()(
	persist(
		(set, get) => {
			const applySignIn = (
				username: string,
				email?: string | null,
				phone?: string | null,
				avatarUrl?: string | null,
				isAdmin?: boolean,
			) => {
				const avatars = { ...get().avatars };
				const resolved = resolveAssetUrl(avatarUrl);
				if (resolved) avatars[username.toLowerCase()] = resolved;
				set({
					session: {
						username,
						email: email ?? null,
						phone: phone ?? null,
						isAdmin: Boolean(isAdmin),
						signedInAt: Date.now(),
					},
					avatars,
				});
				const { defaultRole } = usePreferencesStore.getState();
				if (defaultRole) set({ role: defaultRole });
			};

			return {
				hasHydrated: false,
				session: null,
				role: null,
				avatars: {},
				adminModeEnabled: false,

				login: async (rawIdentifier, rawPassword) => {
					const identifier = rawIdentifier.trim();
					const password = rawPassword.trim();
					if (!identifier || !password) {
						return { ok: false, error: "missingFields" };
					}

					if (isRemoteApiEnabled) {
						try {
							const res = await apiRequest<{ token: string; user: RemoteAuthUser }>(
								"/v1/auth/login",
								{
									method: "POST",
									auth: false,
									body: { identifier, password },
								},
							);
							await setAuthToken(res.token);
							applySignIn(
								res.user.username,
								res.user.email,
								res.user.phone,
								res.user.avatarUrl,
								res.user.isAdmin,
							);
							return { ok: true };
						} catch (error) {
							return { ok: false, error: toAuthError(error) };
						}
					}

					const normalized = identifier.toLowerCase();
					const isAdmin =
						ADMIN_USERNAME !== null &&
						normalized === ADMIN_USERNAME &&
						password === ADMIN_PASSWORD;
					if (isAdmin) {
						applySignIn(ADMIN_USERNAME);
						return { ok: true };
					}

					const phoneGuess = normalizePhoneLocal(identifier);
					const accounts = await storage.getAccounts();
					const matched = accounts.find((acc) => {
						if (acc.password !== password) return false;
						if (acc.username.toLowerCase() === normalized) return true;
						if (acc.email?.toLowerCase() === normalized) return true;
						if (phoneGuess.ok && phoneGuess.value && acc.phone === phoneGuess.value) {
							return true;
						}
						return false;
					});
					if (!matched) return { ok: false, error: "invalidCredentials" };
					applySignIn(matched.username, matched.email, matched.phone);
					return { ok: true };
				},

				register: async (input) => {
					const username = input.username.trim();
					const password = input.password.trim();
					if (!username || !password) {
						return { ok: false, error: "missingFields" };
					}
					if (username.length < 3) {
						return { ok: false, error: "usernameTooShort" };
					}
					if (password.length < 4) {
						return { ok: false, error: "passwordTooShort" };
					}

					const emailCheck = normalizeEmailLocal(input.email);
					if (!emailCheck.ok) return { ok: false, error: "invalidEmail" };
					const phoneCheck = normalizePhoneLocal(input.phone);
					if (!phoneCheck.ok) return { ok: false, error: "invalidPhone" };
					if (!emailCheck.value && !phoneCheck.value) {
						return { ok: false, error: "contactRequired" };
					}

					if (isRemoteApiEnabled) {
						try {
							const res = await apiRequest<{ token: string; user: RemoteAuthUser }>(
								"/v1/auth/register",
								{
									method: "POST",
									auth: false,
									body: {
										username,
										password,
										email: emailCheck.value,
										phone: phoneCheck.value,
									},
								},
							);
							await setAuthToken(res.token);
							applySignIn(
								res.user.username,
								res.user.email,
								res.user.phone,
								res.user.avatarUrl,
								res.user.isAdmin,
							);
							return { ok: true };
						} catch (error) {
							return { ok: false, error: toAuthError(error) };
						}
					}

					const normalized = username.toLowerCase();
					if (normalized === ADMIN_USERNAME) {
						return { ok: false, error: "usernameReserved" };
					}

					const accounts = await storage.getAccounts();
					if (accounts.some((acc) => acc.username.toLowerCase() === normalized)) {
						return { ok: false, error: "usernameTaken" };
					}
					if (
						emailCheck.value &&
						accounts.some((acc) => acc.email?.toLowerCase() === emailCheck.value)
					) {
						return { ok: false, error: "emailTaken" };
					}
					if (
						phoneCheck.value &&
						accounts.some((acc) => acc.phone === phoneCheck.value)
					) {
						return { ok: false, error: "phoneTaken" };
					}

					await storage.saveAccount({
						username,
						email: emailCheck.value,
						phone: phoneCheck.value,
						password,
						createdAt: Date.now(),
					});
					applySignIn(username, emailCheck.value, phoneCheck.value);
					return { ok: true };
				},

				updateContact: async (input) => {
					const session = get().session;
					if (!session) return { ok: false, error: "invalidCredentials" };

					const emailCheck = normalizeEmailLocal(input.email);
					if (!emailCheck.ok) return { ok: false, error: "invalidEmail" };
					const phoneCheck = normalizePhoneLocal(input.phone);
					if (!phoneCheck.ok) return { ok: false, error: "invalidPhone" };
					if (!emailCheck.value && !phoneCheck.value) {
						return { ok: false, error: "contactRequired" };
					}

					if (isRemoteApiEnabled) {
						try {
							const res = await apiRequest<{ user: RemoteAuthUser }>("/v1/auth/profile", {
								method: "PATCH",
								body: {
									email: emailCheck.value ?? "",
									phone: phoneCheck.value ?? "",
								},
							});
							set({
								session: {
									...session,
									email: res.user.email,
									phone: res.user.phone,
									isAdmin: Boolean(res.user.isAdmin),
								},
							});
							return { ok: true };
						} catch (error) {
							return { ok: false, error: toAuthError(error) };
						}
					}

					const accounts = await storage.getAccounts();
					const current = accounts.find(
						(a) => a.username.toLowerCase() === session.username.toLowerCase(),
					);
					if (current) {
						await storage.saveAccount({
							...current,
							email: emailCheck.value,
							phone: phoneCheck.value,
						});
					}
					set({
						session: {
							...session,
							email: emailCheck.value,
							phone: phoneCheck.value,
						},
					});
					return { ok: true };
				},

				logout: () => {
					if (isRemoteApiEnabled) {
						void apiRequest("/v1/auth/logout", { method: "POST" }).catch(() => undefined);
						void setAuthToken(null);
					}
					set({ session: null, role: null, adminModeEnabled: false });
				},

				setRole: (role) => set({ role }),

				setAdminModeEnabled: (enabled) =>
					set((state) => ({
						adminModeEnabled: state.session?.isAdmin === true ? enabled : false,
					})),

				setAvatarUri: (uri) => {
					const username = get().session?.username.toLowerCase();
					if (!username) return;
					const avatars = { ...get().avatars };
					if (uri) avatars[username] = uri;
					else delete avatars[username];
					set({ avatars });
				},

				uploadAvatar: async (localUri) => {
					if (!isRemoteApiEnabled) {
						get().setAvatarUri(localUri);
						return true;
					}
					try {
						const remoteUrl = await uploadAvatarFile(localUri);
						get().setAvatarUri(remoteUrl);
						return true;
					} catch {
						return false;
					}
				},

				removeAvatar: async () => {
					if (!isRemoteApiEnabled) {
						get().setAvatarUri(null);
						return true;
					}
					try {
						await apiRequest("/v1/avatars", { method: "DELETE" });
						get().setAvatarUri(null);
						return true;
					} catch {
						return false;
					}
				},
			};
		},
		{
			name: "@food_service/session_store",
			storage: createJSONStorage(() => AsyncStorage),
			partialize: ({ session, role, avatars }) => ({ session, role, avatars }),
			onRehydrateStorage: () => async (state) => {
				const session = state?.session;
				if (session && isRemoteApiEnabled) {
					const token = await getAuthToken();
					if (!token) {
						useSessionStore.setState({ session: null, role: null });
					} else {
						try {
							const res = await apiRequest<{ user: RemoteAuthUser }>("/v1/auth/me");
							const avatars = { ...useSessionStore.getState().avatars };
							const resolved = resolveAssetUrl(res.user.avatarUrl);
							const key = res.user.username.toLowerCase();
							if (resolved) avatars[key] = resolved;
							else delete avatars[key];
							useSessionStore.setState({
								session: {
									username: res.user.username,
									email: res.user.email,
									phone: res.user.phone,
									isAdmin: Boolean(res.user.isAdmin),
									signedInAt: session.signedInAt,
								},
								avatars,
							});
						} catch (error) {
							// Only clear session when the server explicitly rejects the token.
							if (error instanceof ApiError && error.status === 401) {
								await setAuthToken(null);
								useSessionStore.setState({ session: null, role: null });
							}
						}
					}
				} else if (session && !(await isKnownLocalUser(session.username))) {
					useSessionStore.setState({ session: null, role: null });
				}

				const latest = useSessionStore.getState();
				if (latest.session && latest.role === null) {
					await waitForPreferences();
					useSessionStore.setState({ role: usePreferencesStore.getState().defaultRole });
				}
				useSessionStore.setState({ hasHydrated: true });
			},
		},
	),
);

export const selectUsername = (state: SessionState) => state.session?.username ?? null;

export const selectIsAdmin = (state: SessionState) => state.session?.isAdmin === true;

export const selectAdminActive = (state: SessionState) =>
	state.session?.isAdmin === true && state.adminModeEnabled;

export const selectAvatarUri = (state: SessionState) => {
	const username = state.session?.username.toLowerCase();
	return username ? (state.avatars[username] ?? null) : null;
};
