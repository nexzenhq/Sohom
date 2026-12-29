import type { ReactNode } from "react";
import {
	KeyboardAvoidingView,
	Platform,
	RefreshControl,
	ScrollView,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ScopedVariables } from "uniwind";

import { getColors, getRoleTheme, type RoleKey, useThemeMode } from "@/lib/design-tokens";

import { LinearGradient } from "./styled";

/** Sets `--color-accent` and `--color-accent-foreground` for everything inside to the role's color. */
export const RoleScope = ({ role, children }: { role: RoleKey; children: ReactNode }) => {
	const mode = useThemeMode();
	const theme = getRoleTheme(role, mode);
	return (
		<ScopedVariables
			variables={{
				"--color-accent": theme.accent,
				"--color-accent-foreground": theme.accentForeground,
			}}
		>
			{children}
		</ScopedVariables>
	);
};

/** The role-colored glow that fades into the screen background. */
export const RoleGlow = ({ role }: { role: RoleKey }) => {
	const mode = useThemeMode();
	const [top, middle] = getRoleTheme(role, mode).glow;
	const colors = getColors(mode);
	return (
		<LinearGradient
			pointerEvents="none"
			colors={[top, middle, `${colors.screen}00`]}
			locations={[0, 0.42, 1]}
			className="absolute inset-x-0 top-0 h-[440px]"
		/>
	);
};

export interface ScreenProps {
	role: RoleKey;
	children: ReactNode;
	/** Enables pull to refresh. */
	onRefresh?: () => void;
	refreshing?: boolean;
	/** Tab screens sit above the bottom tab bar, which already handles the bottom safe inset. */
	inTab?: boolean;
}

/**
 * Standard screen shell: role accent + glow, safe area, keyboard avoidance and a scroll view.
 * Children are stacked with a consistent gap, and fade out before they reach the status bar.
 */
export const Screen = ({
	role,
	children,
	onRefresh,
	refreshing = false,
	inTab = false,
}: ScreenProps) => {
	const insets = useSafeAreaInsets();
	const mode = useThemeMode();
	const colors = getColors(mode);
	const {
		accent,
		glow: [glowTop],
	} = getRoleTheme(role, mode);

	return (
		<RoleScope role={role}>
			<View className="flex-1 bg-screen">
				<RoleGlow role={role} />
				<KeyboardAvoidingView
					behavior={Platform.OS === "ios" ? "padding" : undefined}
					className="flex-1"
				>
					<ScrollView
						keyboardShouldPersistTaps="handled"
						showsVerticalScrollIndicator={false}
						refreshControl={
							onRefresh ? (
								<RefreshControl
									refreshing={refreshing}
									onRefresh={onRefresh}
									tintColor={accent}
									colors={[accent]}
									progressBackgroundColor={colors.card}
								/>
							) : undefined
						}
						contentContainerClassName="w-full max-w-[800px] grow gap-3.5 self-center px-5"
						contentContainerStyle={{
							paddingTop: insets.top + 8,
							paddingBottom: inTab
								? Math.max(insets.bottom, 12) + 84
								: insets.bottom + 24,
						}}
					>
						{children}
					</ScrollView>
				</KeyboardAvoidingView>
				<LinearGradient
					pointerEvents="none"
					colors={[glowTop, glowTop, `${glowTop}00`]}
					locations={[0, 0.5, 1]}
					className="absolute inset-x-0 top-0"
					style={{ height: insets.top + 6 }}
				/>
			</View>
		</RoleScope>
	);
};
