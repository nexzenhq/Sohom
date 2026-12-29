import "@/global.css";

import {
	Inter_400Regular,
	Inter_500Medium,
	Inter_600SemiBold,
	Inter_700Bold,
	useFonts,
} from "@expo-google-fonts/inter";
import { QueryClientProvider } from "@tanstack/react-query";
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useMemo } from "react";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { GlobalNotice } from "@/components/global-notice";
import { getColors, useThemeMode } from "@/lib/design-tokens";
import { queryClient } from "@/lib/query-client";
import { startLocationTracking } from "@/stores/location-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useSessionStore } from "@/stores/session-store";

/** Keeps the tabs under a screen opened from a link, so its back button has somewhere to go. */
export const unstable_settings = { anchor: "(tabs)" };

SplashScreen.preventAutoHideAsync();

const RootLayout = () => {
	const mode = useThemeMode();
	const navigationTheme = useMemo(() => {
		const base = mode === "light" ? DefaultTheme : DarkTheme;
		const colors = getColors(mode);
		return {
			...base,
			colors: {
				...base.colors,
				background: colors.screen,
				card: colors.card,
				text: colors.foreground,
				border: colors.border,
			},
		};
	}, [mode]);

	// The native splash stays up until Inter is ready (AnimatedSplashOverlay hides it).
	const [fontsLoaded, fontError] = useFonts({
		Inter_400Regular,
		Inter_500Medium,
		Inter_600SemiBold,
		Inter_700Bold,
	});

	// One GPS watcher for the whole app; screens read it from the location store.
	// Starts once onboarding and post-signup permission setup are done so OS prompts never ambush sign-up.
	const hasOnboarded = usePreferencesStore((s) => s.hasOnboarded);
	const isAuthenticated = useSessionStore((s) => s.session !== null);
	const needsSetup = useSessionStore((s) => s.needsSetup);
	// oxlint-disable-next-line sohom/no-unreasoned-state-sync -- owns the native GPS watcher for the app's lifetime
	useEffect(
		() =>
			hasOnboarded && isAuthenticated && !needsSetup
				? startLocationTracking()
				: undefined,
		[hasOnboarded, isAuthenticated, needsSetup],
	);

	// If a font fails to load, carry on with the system font rather than hang on the splash.
	if (!fontsLoaded && !fontError) return null;

	return (
		// Gesture Handler needs one root view above every screen that uses gestures.
		<GestureHandlerRootView style={{ flex: 1 }}>
			<ThemeProvider value={navigationTheme}>
				<StatusBar style={mode === "dark" ? "light" : "dark"} />
				<ErrorBoundary>
					<QueryClientProvider client={queryClient}>
						<AnimatedSplashOverlay />
						<Stack screenOptions={{ headerShown: false }}>
							<Stack.Screen name="(tabs)" />
							<Stack.Screen name="profile" />
							<Stack.Screen name="broadcast" />
							<Stack.Screen name="welcome" />
							<Stack.Screen name="setup-permissions" />
							<Stack.Screen name="setup-preferences" />
							<Stack.Screen name="safety" />
							<Stack.Screen name="pickup-code" />
							<Stack.Screen name="handoff" />
							<Stack.Screen name="community-new" />
							<Stack.Screen name="community-post" />
							<Stack.Screen name="volunteer" />
							<Stack.Screen name="volunteer-new" />
							<Stack.Screen name="volunteer-signup" />
							<Stack.Screen name="admin" />
							<Stack.Screen
								name="menu"
								options={{
									presentation: "transparentModal",
									animation: "slide_from_right",
								}}
							/>
						</Stack>
						<GlobalNotice />
					</QueryClientProvider>
				</ErrorBoundary>
			</ThemeProvider>
		</GestureHandlerRootView>
	);
};

export default RootLayout;
