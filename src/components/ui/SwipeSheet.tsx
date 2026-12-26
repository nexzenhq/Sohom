import type { ReactNode } from "react";
import { View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
	FadeOutDown,
	ReduceMotion,
	SlideInDown,
	useAnimatedStyle,
	useSharedValue,
	withSpring,
	withTiming,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

/** Past this drag (pt) or fling speed (pt/s), letting go closes the sheet. */
const CLOSE_DISTANCE = 110;
const CLOSE_VELOCITY = 900;
const SPRING = { damping: 20, stiffness: 260, reduceMotion: ReduceMotion.System };

export interface SwipeSheetProps {
	children: ReactNode;
	/** Called after the sheet is swiped away. */
	onDismiss: () => void;
	/** Read by screen readers on the grab handle. */
	handleLabel: string;
}

/**
 * Bottom sheet that slides in and can be swiped down to close. Give it a `key` per item,
 * so a new item slides in fresh. Taps inside still work; the pan only starts after 12pt.
 */
export const SwipeSheet = ({ children, onDismiss, handleLabel }: SwipeSheetProps) => {
	const offset = useSharedValue(0);

	const pan = usePanGesture({
		activeOffsetY: 12,
		failOffsetX: [-24, 24],
		onUpdate: (e) => {
			offset.value = Math.max(0, e.translationY);
		},
		onDeactivate: (e) => {
			if (e.translationY > CLOSE_DISTANCE || e.velocityY > CLOSE_VELOCITY) {
				offset.value = withTiming(
					600,
					{ duration: 180, reduceMotion: ReduceMotion.System },
					() => scheduleOnRN(onDismiss),
				);
				return;
			}
			offset.value = withSpring(0, SPRING);
		},
	});

	const style = useAnimatedStyle(() => ({ transform: [{ translateY: offset.value }] }));

	return (
		<GestureDetector gesture={pan}>
			<Animated.View
				entering={SlideInDown.springify().damping(20)}
				exiting={FadeOutDown.duration(160)}
				style={style}
			>
				<View
					accessible
					accessibilityLabel={handleLabel}
					className="mb-2 h-1.5 w-10 self-center rounded-full bg-subtle"
				/>
				{children}
			</Animated.View>
		</GestureDetector>
	);
};
