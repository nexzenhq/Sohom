import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';

import { DEFAULT_PREFERENCES, storage } from '@/services/storage';
import { AuthSession, FoodRole, NoticeLevel, UiNotice, UserPreferences } from '@/types/food';

export type { FoodRole } from '@/types/food';

interface AppContextValue {
  isHydrating: boolean;
  isAuthenticated: boolean;
  username: string | null;
  avatarUri: string | null;
  role: FoodRole;
  preferences: UserPreferences;
  notice: UiNotice | null;
  login: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  register: (username: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => Promise<void>;
  setRole: (role: FoodRole) => Promise<void>;
  setAvatarUri: (uri: string | null) => Promise<void>;
  updatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  showNotice: (level: NoticeLevel, message: string, autoHideMs?: number) => void;
  dismissNotice: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

/**
 * Demo admin login, read from `.env` (see `.env.example`).
 * Admin login is disabled when either value is unset.
 * EXPO_PUBLIC_ values are inlined into the JS bundle, so treat them as public.
 */
const ADMIN_USERNAME = process.env.EXPO_PUBLIC_ADMIN_USERNAME?.trim().toLowerCase() || null;
const ADMIN_PASSWORD = process.env.EXPO_PUBLIC_ADMIN_PASSWORD || null;

/**
 * Provides auth, account registration, profile avatar, role, and preferences.
 * Session and role are saved to storage and restored on launch.
 */
export function AppProvider({ children }: { children: React.ReactNode }) {
  const [isHydrating, setIsHydrating] = useState(true);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [avatarUri, setAvatarUriState] = useState<string | null>(null);
  const [role, setRoleState] = useState<FoodRole>(null);
  const [preferences, setPreferences] = useState<UserPreferences>(DEFAULT_PREFERENCES);
  const [notice, setNotice] = useState<UiNotice | null>(null);
  const noticeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore preferences, then the saved session and role. A session is dropped
  // if its user no longer exists (account removed or admin disabled in .env).
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [savedPrefs, savedSession, savedRole, accounts] = await Promise.all([
        storage.getPreferences(),
        storage.getSession(),
        storage.getRole(),
        storage.getAccounts(),
      ]);
      const sessionUser = savedSession?.username.toLowerCase();
      const isKnownUser =
        sessionUser !== undefined &&
        (sessionUser === ADMIN_USERNAME ||
          accounts.some((acc) => acc.username.toLowerCase() === sessionUser));

      if (savedSession && isKnownUser) {
        const savedAvatar = await storage.getAvatarUri(savedSession.username);
        if (!mounted) return;
        setSession(savedSession);
        setAvatarUriState(savedAvatar);
        setRoleState(savedRole ?? savedPrefs.defaultRole);
      } else if (savedSession) {
        await storage.clearSession();
      }

      if (!mounted) return;
      setPreferences(savedPrefs);
      setIsHydrating(false);
    })();
    return () => {
      mounted = false;
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    };
  }, []);

  const dismissNotice = useCallback(() => {
    if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
    setNotice(null);
  }, []);

  const showNotice = useCallback(
    (level: NoticeLevel, message: string, autoHideMs = 3500) => {
      if (!preferences.notificationsEnabled && level !== 'error') {
        return;
      }
      if (noticeTimerRef.current) clearTimeout(noticeTimerRef.current);
      setNotice({ id: `notice-${Date.now()}`, level, message, autoHideMs });
      if (autoHideMs > 0) {
        noticeTimerRef.current = setTimeout(() => {
          setNotice(null);
        }, autoHideMs);
      }
    },
    [preferences.notificationsEnabled]
  );

  const applyAuthenticatedUser = useCallback(
    async (resolvedUsername: string) => {
      const nextSession: AuthSession = { username: resolvedUsername, signedInAt: Date.now() };
      setSession(nextSession);
      await storage.setSession(nextSession);
      const savedAvatar = await storage.getAvatarUri(resolvedUsername);
      setAvatarUriState(savedAvatar);
      if (preferences.defaultRole) {
        setRoleState(preferences.defaultRole);
        await storage.setRole(preferences.defaultRole);
      }
    },
    [preferences.defaultRole]
  );

  const login = useCallback(
    async (rawUsername: string, rawPassword: string) => {
      const normalized = rawUsername.trim().toLowerCase();
      const password = rawPassword.trim();

      if (!normalized || !password) {
        return { ok: false, error: 'Please enter both username and password.' };
      }

      const isAdmin =
        ADMIN_USERNAME !== null &&
        ADMIN_PASSWORD !== null &&
        normalized === ADMIN_USERNAME &&
        password === ADMIN_PASSWORD;
      if (isAdmin) {
        await applyAuthenticatedUser(ADMIN_USERNAME);
        return { ok: true };
      }

      const accounts = await storage.getAccounts();
      const matched = accounts.find(
        (acc) => acc.username.toLowerCase() === normalized && acc.password === password
      );
      if (matched) {
        await applyAuthenticatedUser(matched.username);
        return { ok: true };
      }

      return { ok: false, error: 'Invalid username or password.' };
    },
    [applyAuthenticatedUser]
  );

  const register = useCallback(
    async (rawUsername: string, rawPassword: string) => {
      const trimmedUser = rawUsername.trim();
      const normalized = trimmedUser.toLowerCase();
      const password = rawPassword.trim();

      if (!trimmedUser || !password) {
        return { ok: false, error: 'Please enter a username and password.' };
      }
      if (trimmedUser.length < 3) {
        return { ok: false, error: 'Username must be at least 3 characters.' };
      }
      if (password.length < 4) {
        return { ok: false, error: 'Password must be at least 4 characters.' };
      }
      if (normalized === ADMIN_USERNAME) {
        return { ok: false, error: 'That username is reserved.' };
      }

      const accounts = await storage.getAccounts();
      if (accounts.some((acc) => acc.username.toLowerCase() === normalized)) {
        return { ok: false, error: 'An account with that username already exists.' };
      }

      await storage.saveAccount({
        username: trimmedUser,
        password,
        createdAt: Date.now(),
      });
      await applyAuthenticatedUser(trimmedUser);
      return { ok: true };
    },
    [applyAuthenticatedUser]
  );

  const logout = useCallback(async () => {
    setSession(null);
    setAvatarUriState(null);
    setRoleState(null);
    await storage.clearSession();
  }, []);

  const setRole = useCallback(async (nextRole: FoodRole) => {
    setRoleState(nextRole);
    await storage.setRole(nextRole);
  }, []);

  const setAvatarUri = useCallback(
    async (uri: string | null) => {
      setAvatarUriState(uri);
      if (session?.username) {
        await storage.setAvatarUri(session.username, uri);
      }
    },
    [session?.username]
  );

  const updatePreferences = useCallback(
    async (patch: Partial<UserPreferences>) => {
      const next: UserPreferences = { ...preferences, ...patch };
      setPreferences(next);
      await storage.setPreferences(next);
      if (patch.preferredRadiusKm !== undefined) {
        await storage.setRadiusKm(patch.preferredRadiusKm);
      }
    },
    [preferences]
  );

  return (
    <AppContext.Provider
      value={{
        isHydrating,
        isAuthenticated: session !== null,
        username: session?.username ?? null,
        avatarUri,
        role,
        preferences,
        notice,
        login,
        register,
        logout,
        setRole,
        setAvatarUri,
        updatePreferences,
        showNotice,
        dismissNotice,
      }}>
      {children}
    </AppContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useAppState must be used within AppProvider');
  }
  return ctx;
}
