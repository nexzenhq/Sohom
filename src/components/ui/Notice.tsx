import { Pressable, View } from "react-native";

import { useStrings } from "@/i18n";
import type { NoticeLevel, UiNotice } from "@/types/food";

import { AppText } from "./AppText";
import { Icon, type IconName } from "./styled";

const LEVELS: Record<NoticeLevel, { icon: IconName; iconClass: string }> = {
	info: { icon: "information-circle", iconClass: "accent-info" },
	success: { icon: "checkmark-circle", iconClass: "accent-success" },
	warning: { icon: "warning", iconClass: "accent-warning" },
	error: { icon: "alert-circle", iconClass: "accent-danger" },
};

export interface NoticeProps {
	notice: UiNotice;
	onDismiss: () => void;
}

/** Toast-style status message with a dismiss button. */
export const Notice = ({ notice, onDismiss }: NoticeProps) => {
	const t = useStrings();
	const level = LEVELS[notice.level];
	return (
		<View
			accessibilityRole="alert"
			className="flex-row items-center gap-3 rounded-3xl border border-border-strong bg-raised py-3 pr-3 pl-4 shadow-lg"
		>
			<Icon name={level.icon} size={20} colorClassName={level.iconClass} />
			<AppText variant="callout" className="flex-1 font-sans-medium" numberOfLines={2}>
				{notice.message}
			</AppText>
			<Pressable
				accessibilityRole="button"
				accessibilityLabel={t.common.dismiss}
				onPress={onDismiss}
				hitSlop={8}
				className="size-8 items-center justify-center rounded-full active:bg-well"
			>
				<Icon name="close" size={16} colorClassName="accent-muted" />
			</Pressable>
		</View>
	);
};
