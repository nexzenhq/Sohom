import { create } from "zustand";

import { usePreferencesStore } from "@/stores/preferences-store";
import type { NoticeLevel, UiNotice } from "@/types/food";

interface NoticeState {
	notice: UiNotice | null;
	/** Errors always show. Other levels respect the "In-app notices" preference. */
	showNotice: (level: NoticeLevel, message: string, autoHideMs?: number) => void;
	dismissNotice: () => void;
}

let hideTimer: ReturnType<typeof setTimeout> | undefined;

/** The one app-wide toast, rendered by `GlobalNotice`. Not persisted. */
export const useNoticeStore = create<NoticeState>()((set) => ({
	notice: null,
	showNotice: (level, message, autoHideMs = 3500) => {
		if (level !== "error" && !usePreferencesStore.getState().notificationsEnabled) return;
		clearTimeout(hideTimer);
		set({ notice: { id: `notice-${Date.now()}`, level, message, autoHideMs } });
		if (autoHideMs > 0) hideTimer = setTimeout(() => set({ notice: null }), autoHideMs);
	},
	dismissNotice: () => {
		clearTimeout(hideTimer);
		set({ notice: null });
	},
}));
