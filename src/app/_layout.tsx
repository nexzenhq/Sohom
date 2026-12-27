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
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { GlobalNotice } from "@/components/global-notice";
import { COLORS } from "@/lib/design-tokens";
import { queryClient } from "@/lib/query-client";
import { startLocationTracking } from "@/stores/location-store";
import { usePreferencesStore } from "@/stores/preferences-store";

SplashScreen.preventAutoHideAsync();

// Dark-only for now; match navigation's background to our screen color.
const navigationTheme = {
	...DarkTheme,
	colors: { ...DarkTheme.colors, background: COLORS.screen, card: COLORS.card },
};

const RootLayout = () => {
	// The native splash stays up until Inter is ready (AnimatedSplashOverlay hides it).
	const [fontsLoaded, fontError] = useFonts({
		Inter_400Regular,
		Inter_500Medium,
		Inter_600SemiBold,
		Inter_700Bold,
	});

	// One GPS watcher for the whole app; screens read it from the location store.
	// Starts only after the welcome screen, so the permission prompt has context.
	const hasOnboarded = usePreferencesStore((s) => s.hasOnboarded);
	// oxlint-disable-next-line sohom/no-unreasoned-state-sync -- owns the native GPS watcher for the app's lifetime
	useEffect(() => (hasOnboarded ? startLocationTracking() : undefined), [hasOnboarded]);

	// If a font fails to load, carry on with the system font rather than hang on the splash.
	if (!fontsLoaded && !fontError) return null;

	return (
		// Gesture Handler needs one root view above every screen that uses gestures.
		<GestureHandlerRootView style={{ flex: 1 }}>
			<ThemeProvider value={navigationTheme}>
				<StatusBar style="light" />
				<ErrorBoundary>
					<QueryClientProvider client={queryClient}>
						<AnimatedSplashOverlay />
						<Stack screenOptions={{ headerShown: false }}>
							<Stack.Screen name="index" />
							<Stack.Screen name="profile" />
							<Stack.Screen name="explore" />
							<Stack.Screen name="broadcast" />
							<Stack.Screen name="welcome" />
							<Stack.Screen name="safety" />
							<Stack.Screen name="contacts" />
							<Stack.Screen name="pickup-code" />
							<Stack.Screen name="handoff" />
							<Stack.Screen name="community" />
							<Stack.Screen name="community-new" />
							<Stack.Screen name="community-post" />
							<Stack.Screen name="volunteer" />
							<Stack.Screen name="volunteer-new" />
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
