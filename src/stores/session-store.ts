import { create } from "zustand";
import { persist } from "zustand/middleware";

import { persistStorage } from "@/lib/persist-storage";
import { normalizePhone } from "@/lib/phone";
import { queryClient } from "@/lib/query-client";

import {
	ApiError,
	apiRequest,
	getAuthToken,
	resolveAssetUrl,
	setAuthToken,
	uploadAvatarFile,
} from "@/services/api";
import { clearSavedClaims } from "@/services/listings";
import {
	accountRole,
	type AccountType,
	type AuthError,
	type AuthSession,
	type FoodRole,
} from "@/types/food";

export interface RegisterInput {
	username: string;
	password: string;
	email?: string;
	phone?: string;
	accountType?: AccountType;
}

export interface UpdateContactInput {
	email?: string;
	phone?: string;
}

interface RemoteAuthUser {
	username: string;
	email: string | null;
	phone: string | null;
	accountType?: string | null;
	createdAt: number;
	avatarUrl: string | null;
	isAdmin?: boolean;
}

const normalizeAccountType = (raw?: string | null): AccountType =>
	raw === "host" ? "host" : "general";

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
	/** True right after creating an account, until the 2-step setup screens finish. */
	needsSetup: boolean;
	login: (identifier: string, password: string) => Promise<AuthResult>;
	register: (input: RegisterInput) => Promise<AuthResult>;
	updateContact: (input: UpdateContactInput) => Promise<AuthResult>;
	updateAccountType: (accountType: AccountType) => Promise<boolean>;
	logout: () => void;
	setAdminModeEnabled: (enabled: boolean) => void;
	completeSetup: () => void;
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
	"tooManyAttempts",
	"networkError",
]);

const toAuthError = (error: unknown): AuthError => {
	// The server's request limiter answers in plain text, so it has no error code.
	if (error instanceof ApiError && error.status === 429) return "tooManyAttempts";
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

/**
 * Signed-in user, account type (General or Host), and avatars. Persisted to AsyncStorage.
 * Accounts live on the Sohom server; this keeps the signed-in copy.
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
				accountType?: string | null,
			) => {
				const avatars = { ...get().avatars };
				const resolved = resolveAssetUrl(avatarUrl);
				if (resolved) avatars[username.toLowerCase()] = resolved;
				const resolvedType = normalizeAccountType(accountType);
				set({
					session: {
						username,
						email: email ?? null,
						phone: phone ?? null,
						accountType: resolvedType,
						isAdmin: Boolean(isAdmin),
						signedInAt: Date.now(),
					},
					role: accountRole(resolvedType),
					avatars,
				});
			};

			return {
				hasHydrated: false,
				session: null,
				role: null,
				avatars: {},
				adminModeEnabled: false,
				needsSetup: false,

				login: async (rawIdentifier, rawPassword) => {
					const identifier = rawIdentifier.trim();
					const password = rawPassword.trim();
					if (!identifier || !password) {
						return { ok: false, error: "missingFields" };
					}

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
							res.user.accountType,
						);
						return { ok: true };
					} catch (error) {
						return { ok: false, error: toAuthError(error) };
					}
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
					if (password.length < 8) {
						return { ok: false, error: "passwordTooShort" };
					}

					const emailCheck = normalizeEmailLocal(input.email);
					if (!emailCheck.ok) return { ok: false, error: "invalidEmail" };
					const phoneCheck = normalizePhone(input.phone);
					if (!phoneCheck.ok) return { ok: false, error: "invalidPhone" };
					if (!emailCheck.value && !phoneCheck.value) {
						return { ok: false, error: "contactRequired" };
					}

					const accountType = normalizeAccountType(input.accountType);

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
									accountType,
								},
							},
						);
						await setAuthToken(res.token);
						set({ needsSetup: true });
						applySignIn(
							res.user.username,
							res.user.email,
							res.user.phone,
							res.user.avatarUrl,
							res.user.isAdmin,
							res.user.accountType ?? accountType,
						);
						return { ok: true };
					} catch (error) {
						return { ok: false, error: toAuthError(error) };
					}
				},

				updateContact: async (input) => {
					const session = get().session;
					if (!session) return { ok: false, error: "invalidCredentials" };

					const emailCheck = normalizeEmailLocal(input.email);
					if (!emailCheck.ok) return { ok: false, error: "invalidEmail" };
					const phoneCheck = normalizePhone(input.phone);
					if (!phoneCheck.ok) return { ok: false, error: "invalidPhone" };
					if (!emailCheck.value && !phoneCheck.value) {
						return { ok: false, error: "contactRequired" };
					}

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
				},

				updateAccountType: async (accountType) => {
					const session = get().session;
					if (!session) return false;
					try {
						const res = await apiRequest<{ user: RemoteAuthUser }>("/v1/auth/profile", {
							method: "PATCH",
							body: { accountType },
						});
						const resolvedType = normalizeAccountType(
							res.user.accountType ?? accountType,
						);
						set({
							session: { ...session, accountType: resolvedType },
							role: accountRole(resolvedType),
						});
						return true;
					} catch {
						return false;
					}
				},

				logout: () => {
					const username = get().session?.username;
					if (username) void clearSavedClaims(username);
					void apiRequest("/v1/auth/logout", { method: "POST" }).catch(() => undefined);
					void setAuthToken(null);
					set({ session: null, role: null, adminModeEnabled: false, needsSetup: false });
					// Cached meals carry this account's pickups and exact spots.
					void queryClient.resetQueries();
				},

				setAdminModeEnabled: (enabled) =>
					set((state) => ({
						adminModeEnabled: state.session?.isAdmin === true ? enabled : false,
					})),

				completeSetup: () => set({ needsSetup: false }),

				setAvatarUri: (uri) => {
					const username = get().session?.username.toLowerCase();
					if (!username) return;
					const avatars = { ...get().avatars };
					if (uri) avatars[username] = uri;
					else delete avatars[username];
					set({ avatars });
				},

				uploadAvatar: async (localUri) => {
					try {
						const remoteUrl = await uploadAvatarFile(localUri);
						get().setAvatarUri(remoteUrl);
						return true;
					} catch {
						return false;
					}
				},

				removeAvatar: async () => {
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
			storage: persistStorage,
			partialize: ({ session, role, avatars }) => ({ session, role, avatars }),
			onRehydrateStorage: () => async (state) => {
				const saved = state?.session;
				if (!saved) {
					useSessionStore.setState({ hasHydrated: true });
					return;
				}
				if (!(await getAuthToken())) {
					useSessionStore.setState({ session: null, role: null, hasHydrated: true });
					return;
				}
				// Show the saved session right away; checking it can take a while on slow networks.
				useSessionStore.setState({
					role: accountRole(normalizeAccountType(saved.accountType)),
					hasHydrated: true,
				});

				const isStillSaved = () => useSessionStore.getState().session === saved;
				try {
					const { user } = await apiRequest<{ user: RemoteAuthUser }>("/v1/auth/me");
					if (!isStillSaved()) return;
					const avatars = { ...useSessionStore.getState().avatars };
					const avatarUrl = resolveAssetUrl(user.avatarUrl);
					const key = user.username.toLowerCase();
					if (avatarUrl) avatars[key] = avatarUrl;
					else delete avatars[key];
					const accountType = normalizeAccountType(user.accountType ?? saved.accountType);
					useSessionStore.setState({
						session: {
							username: user.username,
							email: user.email,
							phone: user.phone,
							accountType,
							isAdmin: Boolean(user.isAdmin),
							signedInAt: saved.signedInAt,
						},
						role: accountRole(accountType),
						avatars,
					});
				} catch (error) {
					// Only sign out when the server explicitly rejects the token.
					if (error instanceof ApiError && error.status === 401 && isStillSaved()) {
						await setAuthToken(null);
						useSessionStore.setState({ session: null, role: null });
					}
				}
			},
		},
	),
);

export const selectUsername = (state: SessionState) => state.session?.username ?? null;

export const selectAccountType = (state: SessionState): AccountType =>
	state.session?.accountType === "host" ? "host" : "general";

export const selectIsAdmin = (state: SessionState) => state.session?.isAdmin === true;

export const selectAdminActive = (state: SessionState) =>
	state.session?.isAdmin === true && state.adminModeEnabled;

export const selectAvatarUri = (state: SessionState) => {
	const username = state.session?.username.toLowerCase();
	return username ? (state.avatars[username] ?? null) : null;
};
