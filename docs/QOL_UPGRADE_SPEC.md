# Nexzen Food Service — QoL & Feature Upgrade Spec

## Stack & Constraints

- Framework: Expo (React Native, TypeScript, Expo Router under `src/app`).
- Maps: Leaflet / OpenStreetMap inside WebView (no Google Maps SDK/API key).
- Target: Android-first (must work in Expo Go; no mandatory local Android SDK/Gradle edits).
- Visuals: Do NOT redesign glassmorphism, palette, fonts, or hand-drawn/custom assets.

## Future UI Overhaul Scope (Strict Gate)

- **Current Rule:** Leave existing visual styling, colors, layout chrome, and placeholder assets untouched during this pass.
- **Architectural Readiness:** Keep all new logic, state, and data fetching decoupled from presentation (use hooks, services, and headless/typed props) so a future UI overhaul and custom asset swap can be done purely in the presentation layer without rewriting business logic.
- **Activation Gate:** Only perform UI redesigns, layout overhauls, theme changes, or custom asset integrations when explicitly instructed by the user in a future prompt.

## Deliverables

1. `src/types/food.ts` — Shared types for Role, AuthSession, FoodListing, GeoPoint, UiNotice.
2. `src/services/storage.ts` — Typed persistence wrapper (session, role, queued mutations).
3. `src/services/listings.ts` — Repository interface + mock/local store with TTL expiry & Haversine distance.
4. `src/stores/location-store.ts` (Zustand): one app-wide GPS watcher with permission states, accuracy, staleness, cleanup, and retry.
5. `src/components/ErrorBoundary.tsx` & `src/components/NoticeBanner.tsx` — Crash containment + non-blocking feedback.
6. Upgrade existing screens/map:
   - Auth/Login: `__DEV__` quick-fill guard, submit lock, persisted session restore.
   - Home/Role: Persist & highlight active role; quick status summary for active broadcast.
   - Live Map: Throttled marker sync, pin-tap detail sheet, radius filter, server broadcast controls (create/extend/pause/claim), dev-only perf monitor toggle.

## Non-Goals

- No backend server setup or paid third-party APIs.
- No UI theme overhauls, layout redesigns, or asset generation unless explicitly requested in a future prompt.

## Verification Gates

- `npx tsc --noEmit` exits 0.
- `npx expo-doctor` has no blocking errors.
- `npx expo export --platform android` succeeds.
