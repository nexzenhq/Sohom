import { cn } from "@/lib/cn";

import { PressableScale } from "./PressableScale";

import { Icon, type IconName } from "./styled";

export interface IconButtonProps {
	icon: IconName;
	accessibilityLabel: string;
	onPress?: () => void;
	variant?: "well" | "card" | "ghost" | "primary";
	size?: "default" | "large";
	disabled?: boolean;
	className?: string;
}

/** [container, icon] classes per variant. `well` is the dark circle used inside cards. */
const VARIANT_CLASSES = {
	well: ["bg-well", "accent-foreground"],
	card: ["bg-card border border-border", "accent-foreground"],
	ghost: ["bg-transparent", "accent-foreground"],
	primary: ["bg-accent", "accent-accent-foreground"],
} as const;

/** Round icon-only button. */
export const IconButton = ({
	icon,
	accessibilityLabel,
	onPress,
	variant = "well",
	size = "default",
	disabled,
	className,
}: IconButtonProps) => {
	const [containerClass, iconClass] = VARIANT_CLASSES[variant];
	return (
		<PressableScale
			accessibilityRole="button"
			accessibilityLabel={accessibilityLabel}
			disabled={disabled}
			onPress={onPress}
			hitSlop={6}
			className={cn(
				"items-center justify-center rounded-full active:opacity-70",
				size === "large" ? "size-14" : "size-11",
				containerClass,
				disabled && "opacity-40",
				className,
			)}
		>
			<Icon name={icon} size={size === "large" ? 24 : 20} colorClassName={iconClass} />
		</PressableScale>
	);
};
