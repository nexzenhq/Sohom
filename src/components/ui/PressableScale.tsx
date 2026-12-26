import type { ComponentProps } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
	ReduceMotion,
	useAnimatedStyle,
	useSharedValue,
	withSpring,
} from "react-native-reanimated";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Quick, slightly damped spring. Skipped when the phone's "Remove animations" is on. */
const SPRING = { damping: 18, stiffness: 420, reduceMotion: ReduceMotion.System };

export type PressableScaleProps = Omit<ComponentProps<typeof Pressable>, "style"> & {
	style?: StyleProp<ViewStyle>;
	/** How far it shrinks while held. Keep subtle; big targets look odd shrinking a lot. */
	pressedScale?: number;
};

/**
 * Drop-in `Pressable` that shrinks a little while pressed, on the UI thread,
 * so taps feel answered even on slow phones. Takes `className` like any Pressable.
 */
export const PressableScale = ({
	pressedScale = 0.96,
	onPressIn,
	onPressOut,
	style,
	...props
}: PressableScaleProps) => {
	const scale = useSharedValue(1);
	const animatedStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

	return (
		<AnimatedPressable
			{...props}
			style={[style, animatedStyle]}
			onPressIn={(event) => {
				scale.set(withSpring(pressedScale, SPRING));
				onPressIn?.(event);
			}}
			onPressOut={(event) => {
				scale.set(withSpring(1, SPRING));
				onPressOut?.(event);
			}}
		/>
	);
};
