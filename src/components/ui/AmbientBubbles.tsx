import { useEffect } from "react";
import { View } from "react-native";
import Animated, {
	Easing,
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withRepeat,
	withTiming,
} from "react-native-reanimated";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

import { ROLE_THEMES, type RoleKey } from "@/lib/design-tokens";
import { usePreferencesStore } from "@/stores/preferences-store";

interface BubbleSpec {
	size: number;
	/** Resting position, in pt from the top-left. */
	left: number;
	top: number;
	/** How far it drifts, in pt. */
	dx: number;
	dy: number;
	durationMs: number;
	/** Which role color: the bright accent or the deeper glow. */
	tone: "accent" | "glow";
}

/** Three slow, soft blobs. Few and big on purpose: cheap to draw, still feels alive. */
const BUBBLES: readonly BubbleSpec[] = [
	{ size: 320, left: -90, top: -40, dx: 50, dy: 40, durationMs: 11000, tone: "glow" },
	{ size: 240, left: 180, top: 120, dx: -45, dy: 55, durationMs: 9000, tone: "accent" },
	{ size: 280, left: 40, top: 380, dx: 40, dy: -45, durationMs: 13000, tone: "glow" },
];

const Bubble = ({ spec, color }: { spec: BubbleSpec; color: string }) => {
	const progress = useSharedValue(0);

	// oxlint-disable-next-line sohom/no-unreasoned-state-sync -- starts a looping UI-thread animation once on mount
	useEffect(() => {
		progress.set(
			withRepeat(
				withTiming(1, {
					duration: spec.durationMs,
					easing: Easing.inOut(Easing.sin),
					reduceMotion: ReduceMotion.System,
				}),
				-1,
				true,
			),
		);
	}, [progress, spec.durationMs]);

	const style = useAnimatedStyle(() => ({
		transform: [
			{ translateX: spec.dx * progress.value },
			{ translateY: spec.dy * progress.value },
			{ scale: 1 + 0.08 * progress.value },
		],
	}));

	const r = spec.size / 2;
	return (
		<Animated.View
			className="absolute"
			style={[
				{ left: spec.left, top: spec.top, width: spec.size, height: spec.size },
				style,
			]}
		>
			{/* A radial fade gives a soft edge without a blur pass, which cheap GPUs struggle with. */}
			<Svg width={spec.size} height={spec.size}>
				<Defs>
					<RadialGradient id="bubble" cx="50%" cy="50%" r="50%">
						<Stop offset="0" stopColor={color} stopOpacity={0.32} />
						<Stop offset="1" stopColor={color} stopOpacity={0} />
					</RadialGradient>
				</Defs>
				<Circle cx={r} cy={r} r={r} fill="url(#bubble)" />
			</Svg>
		</Animated.View>
	);
};

/**
 * Slowly drifting role-colored bubbles behind a screen. Off in Lite mode; frozen when the
 * phone's "Remove animations" setting is on.
 */
export const AmbientBubbles = ({ role }: { role: RoleKey }) => {
	const liteMode = usePreferencesStore((s) => s.liteMode);
	if (liteMode) return null;

	const theme = ROLE_THEMES[role];
	return (
		<View pointerEvents="none" className="absolute inset-0 overflow-hidden">
			{BUBBLES.map((spec) => (
				<Bubble
					key={spec.left}
					spec={spec}
					color={spec.tone === "accent" ? theme.accent : theme.glow[0]}
				/>
			))}
		</View>
	);
};
