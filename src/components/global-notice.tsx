import { View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, {
	useAnimatedStyle,
	useSharedValue,
	withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import { Notice } from "@/components/ui/Notice";
import { timing, useMotion } from "@/lib/motion";
import { useNoticeStore } from "@/stores/notice-store";
import type { UiNotice } from "@/types/food";

/** Past this sideways drag (pt), letting go dismisses the notice. */
const SWIPE_DISTANCE = 90;

/** One notice that slides in, and can be swiped left or right to dismiss. */
const SwipeableNotice = ({
	notice,
	onDismiss,
}: {
	notice: UiNotice;
	onDismiss: () => void;
}) => {
	const offset = useSharedValue(0);
	const motion = useMotion();
	const pan = usePanGesture({
		activeOffsetX: [-12, 12],
		onUpdate: (e) => {
			offset.value = e.translationX;
		},
		onDeactivate: (e) => {
			if (Math.abs(e.translationX) > SWIPE_DISTANCE) {
				offset.value = withTiming(Math.sign(e.translationX) * 500, timing.fast, () =>
					scheduleOnRN(onDismiss),
				);
				return;
			}
			offset.value = withTiming(0, timing.base);
		},
	});
	const style = useAnimatedStyle(() => ({
		transform: [{ translateX: offset.value }],
		opacity: 1 - Math.min(Math.abs(offset.value) / 300, 0.6),
	}));

	return (
		<Animated.View entering={motion.dropIn} exiting={motion.liftOut}>
			<GestureDetector gesture={pan}>
				<Animated.View style={style}>
					<Notice notice={notice} onDismiss={onDismiss} />
				</Animated.View>
			</GestureDetector>
		</Animated.View>
	);
};

/** App-wide toast, rendered once in the root layout above every screen. */
export const GlobalNotice = () => {
	const notice = useNoticeStore((s) => s.notice);
	const dismissNotice = useNoticeStore((s) => s.dismissNotice);
	const insets = useSafeAreaInsets();

	return (
		<View
			pointerEvents="box-none"
			className="absolute inset-x-4 z-50"
			style={{ top: insets.top + 8 }}
		>
			{/* The container stays mounted so the notice can animate out. */}
			{notice ? (
				<SwipeableNotice key={notice.id} notice={notice} onDismiss={dismissNotice} />
			) : null}
		</View>
	);
};
