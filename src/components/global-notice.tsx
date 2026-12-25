import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Notice } from "@/components/ui/Notice";
import { useAppState } from "@/context/app-context";

/** App-wide toast, rendered once in the root layout above every screen. */
export function GlobalNotice() {
	const { notice, dismissNotice } = useAppState();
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
}
