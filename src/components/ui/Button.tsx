import { ActivityIndicator } from "react-native";

import { cn } from "@/lib/cn";

import { PressableScale } from "./PressableScale";

import { AppText } from "./AppText";
import { Icon, type IconName } from "./styled";

export interface ButtonProps {
	label: string;
	onPress: () => void;
	icon?: IconName;
	tone?: "primary" | "secondary" | "ghost" | "danger";
	size?: "default" | "compact";
	disabled?: boolean;
	loading?: boolean;
	fullWidth?: boolean;
	accessibilityHint?: string;
	className?: string;
}

/** [container, label, icon] classes per tone. */
const TONE_CLASSES = {
	primary: ["bg-accent", "text-accent-foreground", "accent-accent-foreground"],
	secondary: ["bg-raised", "text-foreground", "accent-foreground"],
	ghost: ["bg-transparent", "text-foreground", "accent-foreground"],
	danger: ["bg-danger/15", "text-danger", "accent-danger"],
} as const;

/** Pill button. `primary` follows the current role accent. */
export const Button = ({
	label,
	onPress,
	icon,
	tone = "secondary",
	size = "default",
	disabled,
	loading,
	fullWidth,
	accessibilityHint,
	className,
}: ButtonProps) => {
	const [containerClass, labelClass, iconClass] = TONE_CLASSES[tone];
	const inactive = Boolean(disabled || loading);

	return (
		<PressableScale
			accessibilityRole="button"
			accessibilityLabel={label}
			accessibilityHint={accessibilityHint}
			accessibilityState={{ disabled: inactive, busy: Boolean(loading) }}
			disabled={inactive}
			onPress={onPress}
			className={cn(
				"flex-row items-center justify-center gap-2 rounded-full active:opacity-75",
				size === "compact" ? "min-h-11 px-4" : "min-h-[52px] px-6",
				fullWidth ? "w-full" : "self-start",
				containerClass,
				disabled && "opacity-40",
				className,
			)}
		>
			{loading ? (
				<ActivityIndicator size="small" colorClassName={iconClass} />
			) : icon ? (
				<Icon
					name={icon}
					size={size === "compact" ? 15 : 18}
					colorClassName={iconClass}
				/>
			) : null}
			<AppText
				variant={size === "compact" ? "caption" : "body"}
				className={cn("font-sans-semibold", labelClass)}
			>
				{label}
			</AppText>
		</PressableScale>
	);
};
