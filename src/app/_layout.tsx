import "@/global.css";

import {
	Inter_400Regular,
	Inter_500Medium,
	Inter_600SemiBold,
	Inter_700Bold,
	useFonts,
} from "@expo-google-fonts/inter";
import { QueryClientProvider } from "@tanstack/react-query";
import { DarkTheme, Stack, ThemeProvider } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { GlobalNotice } from "@/components/global-notice";
import { AppProvider } from "@/context/app-context";
import { COLORS } from "@/lib/design-tokens";
import { queryClient } from "@/lib/query-client";
import { startLocationTracking } from "@/stores/location-store";

SplashScreen.preventAutoHideAsync();

// Dark-only for now; match navigation's background to our screen color.
const navigationTheme = {
	...DarkTheme,
	colors: { ...DarkTheme.colors, background: COLORS.screen, card: COLORS.card },
};

export default function RootLayout() {
	// The native splash stays up until Inter is ready (AnimatedSplashOverlay hides it).
	const [fontsLoaded, fontError] = useFonts({
		Inter_400Regular,
		Inter_500Medium,
		Inter_600SemiBold,
		Inter_700Bold,
	});

	// One GPS watcher for the whole app; screens read it from the location store.
	// oxlint-disable-next-line sohom/no-unreasoned-state-sync -- owns the native GPS watcher for the app's lifetime
	useEffect(() => startLocationTracking(), []);

	// If a font fails to load, carry on with the system font rather than hang on the splash.
	if (!fontsLoaded && !fontError) return null;

	return (
		<ThemeProvider value={navigationTheme}>
			<StatusBar style="light" />
			<ErrorBoundary>
				<QueryClientProvider client={queryClient}>
					<AppProvider>
						<AnimatedSplashOverlay />
						<Stack screenOptions={{ headerShown: false }}>
							<Stack.Screen name="index" />
							<Stack.Screen name="profile" />
							<Stack.Screen name="explore" />
						</Stack>
						<GlobalNotice />
					</AppProvider>
				</QueryClientProvider>
			</ErrorBoundary>
		</ThemeProvider>
	);
}
