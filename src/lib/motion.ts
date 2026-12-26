import {
	Easing,
	FadeIn,
	FadeInDown,
	FadeInUp,
	FadeOut,
	FadeOutDown,
	FadeOutUp,
	LinearTransition,
	ReduceMotion,
} from "react-native-reanimated";

/**
 * One motion language for the app: short, eased, no overshoot. Springs are avoided on
 * purpose; they bounce and keep moving, which reads as cheap on a slow phone.
 * Everything follows the phone's "Remove animations" setting.
 */
const EASE_OUT = Easing.out(Easing.cubic);
const FAST = 140;
const BASE = 200;

/** For `withTiming` on shared values (press, drag release). */
export const timing = {
	fast: { duration: FAST, easing: EASE_OUT, reduceMotion: ReduceMotion.System },
	base: { duration: BASE, easing: EASE_OUT, reduceMotion: ReduceMotion.System },
} as const;

/** Layout animations for `entering`, `exiting` and `layout`. */
export const motion = {
	fadeIn: FadeIn.duration(BASE).easing(EASE_OUT),
	fadeOut: FadeOut.duration(FAST).easing(EASE_OUT),
	riseIn: FadeInDown.duration(BASE).easing(EASE_OUT),
	sinkOut: FadeOutDown.duration(FAST).easing(EASE_OUT),
	dropIn: FadeInUp.duration(BASE).easing(EASE_OUT),
	liftOut: FadeOutUp.duration(FAST).easing(EASE_OUT),
	layout: LinearTransition.duration(BASE).easing(EASE_OUT),
} as const;
