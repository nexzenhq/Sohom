import type { ReactNode } from "react";
import { View } from "react-native";

import { cn } from "@/lib/cn";

import { AppText } from "./AppText";
import { Icon, type IconName } from "./styled";

export interface EmptyStateProps {
	icon: IconName;
	title: string;
	hint?: string;
	/** Usually one button: the way out of this state. */
	action?: ReactNode;
	className?: string;
}

/** Centered icon, message and next step for a list with nothing in it. */
export const EmptyState = ({ icon, title, hint, action, className }: EmptyStateProps) => (
	<View className={cn("items-center gap-4 px-2 py-6", className)}>
		<View className="size-14 items-center justify-center rounded-full bg-raised">
			<Icon name={icon} size={24} colorClassName="accent-accent" />
		</View>
		<View className="items-center gap-1">
			<AppText variant="headline" className="text-center">
				{title}
			</AppText>
			{hint ? (
				<AppText variant="callout" tone="muted" className="text-center">
					{hint}
				</AppText>
			) : null}
		</View>
		{action}
	</View>
);
