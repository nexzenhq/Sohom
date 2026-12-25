import type { ReactNode } from "react";
import { View } from "react-native";

import { AppText } from "./AppText";
import { Icon, type IconName } from "./styled";

export interface SectionHeaderProps {
	title: string;
	icon?: IconName;
	/** Right-aligned slot, e.g. a chip group or a link. */
	trailing?: ReactNode;
}

/** Icon + title row above a group of cards ("Proxima A*" row in the reference). */
export function SectionHeader({ title, icon, trailing }: SectionHeaderProps) {
	return (
		<View className="flex-row items-center gap-2.5 px-1">
			{icon ? <Icon name={icon} size={20} colorClassName="accent-foreground" /> : null}
			<AppText variant="headline" className="flex-1">
				{title}
			</AppText>
			{trailing}
		</View>
	);
}
