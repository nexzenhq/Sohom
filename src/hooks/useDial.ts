import { Linking } from "react-native";

import { useStrings } from "@/i18n";
import { telUrl } from "@/lib/help-contacts";
import { useNoticeStore } from "@/stores/notice-store";

/** Opens the dialer for a number, or says the contact isn't set up while it's a placeholder. */
export const useDial = () => {
	const t = useStrings();
	const showNotice = useNoticeStore((s) => s.showNotice);
	return (phone: string | null) => {
		if (!phone) {
			showNotice("info", t.menu.comingSoon);
			return;
		}
		Linking.openURL(telUrl(phone)).catch(() => showNotice("error", t.menu.comingSoon));
	};
};
