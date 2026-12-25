import * as SplashScreen from "expo-splash-screen";
import { useState } from "react";
import { View } from "react-native";
import Animated, { Easing, Keyframe } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { Image } from "@/components/ui/styled";

const DURATION = 600;
const OVERLAY_CLASS = "absolute inset-0 z-[1000] items-center justify-center bg-screen";

const splashKeyframe = new Keyframe({
	0: { transform: [{ scale: 1 }], opacity: 1 },
	20: { opacity: 1 },
	70: { opacity: 0, easing: Easing.elastic(0.7) },
	100: { opacity: 0, transform: [{ scale: 1 }], easing: Easing.elastic(0.7) },
});

/**
 * Copy of the native splash drawn in JS. Once it lays out it hides the native splash,
 * then fades itself out and unmounts.
 */
export const AnimatedSplashOverlay = () => {
	const [animate, setAnimate] = useState(false);
	const [visible, setVisible] = useState(true);

	if (!visible) return null;

	const image = (
		// Same image and size as the native splash (app.json: expo-splash-screen imageWidth).
		<Image className="size-24" source={require("@/assets/images/splash-icon.png")} />
	);

	return animate ? (
		<Animated.View
			entering={splashKeyframe.duration(DURATION).withCallback((finished) => {
				"worklet";
				if (finished) {
					scheduleOnRN(setVisible, false);
				}
			})}
			className={OVERLAY_CLASS}
		>
			{image}
		</Animated.View>
	) : (
		<View
			onLayout={() => {
				SplashScreen.hideAsync().finally(() => {
					setAnimate(true);
				});
			}}
			className={OVERLAY_CLASS}
		>
			{image}
		</View>
	);
};
