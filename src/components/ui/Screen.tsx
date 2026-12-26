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

import { COLORS, ROLE_THEMES, type RoleKey } from "@/lib/design-tokens";

import { AmbientBubbles } from "./AmbientBubbles";
import { LinearGradient } from "./styled";

/** Sets `--color-accent` for everything inside to the role's color. */
export const RoleScope = ({ role, children }: { role: RoleKey; children: ReactNode }) => {
	return (
		<ScopedVariables variables={{ "--color-accent": ROLE_THEMES[role].accent }}>
			{children}
		</ScopedVariables>
	);
};

/** The role-colored glow that fades into the dark screen. */
export const RoleGlow = ({ role }: { role: RoleKey }) => {
	const [top, middle] = ROLE_THEMES[role].glow;
	return (
		<LinearGradient
			pointerEvents="none"
			colors={[top, middle, `${COLORS.screen}00`]}
			locations={[0, 0.42, 1]}
			className="absolute inset-x-0 top-0 h-[520px]"
		/>
	);
};

export interface ScreenProps {
	role: RoleKey;
	children: ReactNode;
	/** Enables pull to refresh. */
	onRefresh?: () => void;
	refreshing?: boolean;
}

/**
 * Standard screen shell: role accent + glow, safe area, keyboard avoidance and a scroll view.
 * Children are stacked with a consistent gap.
 */
export const Screen = ({
	role,
	children,
	onRefresh,
	refreshing = false,
}: ScreenProps) => {
	const insets = useSafeAreaInsets();
	return (
		<RoleScope role={role}>
			<View className="flex-1 bg-screen">
				<RoleGlow role={role} />
				<AmbientBubbles role={role} />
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
									tintColor={ROLE_THEMES[role].accent}
									colors={[ROLE_THEMES[role].accent]}
									progressBackgroundColor={COLORS.card}
								/>
							) : undefined
						}
						contentContainerClassName="w-full max-w-[800px] grow gap-4 self-center px-5"
						contentContainerStyle={{
							paddingTop: insets.top + 8,
							paddingBottom: insets.bottom + 24,
						}}
					>
						{children}
					</ScrollView>
				</KeyboardAvoidingView>
			</View>
		</RoleScope>
	);
};
