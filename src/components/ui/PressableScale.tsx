import type { ComponentProps } from "react";
import { Pressable, type StyleProp, type ViewStyle } from "react-native";
import Animated, {
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";

import { timing } from "@/lib/motion";

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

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
	pressedScale = 0.97,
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
				scale.set(withTiming(pressedScale, timing.fast));
				onPressIn?.(event);
			}}
			onPressOut={(event) => {
				scale.set(withTiming(1, timing.base));
				onPressOut?.(event);
			}}
		/>
	);
};
