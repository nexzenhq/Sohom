import type { ReactNode } from "react";
import { Switch, View } from "react-native";

import { cn } from "@/lib/cn";

import { PressableScale } from "./PressableScale";

import { AppText } from "./AppText";
import { Icon, type IconName } from "./styled";

export interface ListRowProps {
	title: string;
	subtitle?: string;
	icon?: IconName;
	/** Right-side slot. Defaults to a chevron when the row is pressable. */
	trailing?: ReactNode;
	onPress?: () => void;
	/** Defaults to the title and subtitle. */
	accessibilityLabel?: string;
	className?: string;
}

/** Icon + title/subtitle row used in lists and settings. */
export const ListRow = ({
	title,
	subtitle,
	icon,
	trailing,
	onPress,
	accessibilityLabel,
	className,
}: ListRowProps) => {
	const content = (
		<>
			{icon ? (
				<View className="size-10 items-center justify-center rounded-full bg-well">
					<Icon name={icon} size={18} colorClassName="accent-foreground" />
				</View>
			) : null}
			<View className="flex-1 gap-0.5">
				<AppText variant="callout" className="font-sans-medium" numberOfLines={1}>
					{title}
				</AppText>
				{subtitle ? (
					<AppText variant="caption" tone="muted" numberOfLines={2}>
						{subtitle}
					</AppText>
				) : null}
			</View>
			{trailing ??
				(onPress ? (
					<Icon name="chevron-forward" size={18} colorClassName="accent-subtle" />
				) : null)}
		</>
	);

	const classes = cn("min-h-14 flex-row items-center gap-3 py-2", className);
	if (!onPress) return <View className={classes}>{content}</View>;
	return (
		<PressableScale
			pressedScale={0.98}
			accessibilityRole="button"
			accessibilityLabel={
				accessibilityLabel ?? [title, subtitle].filter(Boolean).join(", ")
			}
			onPress={onPress}
			className={cn(classes, "active:opacity-70")}
		>
			{content}
		</PressableScale>
	);
};

export interface SwitchRowProps {
	title: string;
	subtitle?: string;
	icon?: IconName;
	value: boolean;
	onValueChange: (value: boolean) => void;
}

export const SwitchRow = ({ value, onValueChange, ...rowProps }: SwitchRowProps) => {
	return (
		<ListRow
			{...rowProps}
			trailing={
				<Switch
					value={value}
					onValueChange={onValueChange}
					thumbColorClassName="accent-foreground"
					trackColorOnClassName="accent-accent"
					trackColorOffClassName="accent-raised"
					ios_backgroundColorClassName="accent-raised"
				/>
			}
		/>
	);
};
