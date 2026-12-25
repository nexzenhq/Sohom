import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Notice } from "@/components/ui/Notice";
import { useNoticeStore } from "@/stores/notice-store";

/** App-wide toast, rendered once in the root layout above every screen. */
export const GlobalNotice = () => {
	const notice = useNoticeStore((s) => s.notice);
	const dismissNotice = useNoticeStore((s) => s.dismissNotice);
	const insets = useSafeAreaInsets();
	if (!notice) return null;

	return (
		<View
			pointerEvents="box-none"
			className="absolute inset-x-4 z-50"
			style={{ top: insets.top + 8 }}
		>
			<Notice notice={notice} onDismiss={dismissNotice} />
		</View>
	);
};
