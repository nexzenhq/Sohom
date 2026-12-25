import { Text, type TextProps } from "react-native";

import { cn } from "@/lib/cn";

/** Type scale. Mirrors the reference: big airy display text, compact UI text. */
const VARIANT_CLASSES = {
	display: "text-[38px] leading-[44px] tracking-tight font-sans-medium",
	title: "text-2xl leading-8 tracking-tight font-sans-semibold",
	headline: "text-[17px] leading-6 font-sans-semibold",
	body: "text-[15px] leading-[22px]",
	callout: "text-sm leading-5",
	caption: "text-[13px] leading-[18px]",
	label: "text-xs leading-4 font-sans-medium",
} as const;

const TONE_CLASSES = {
	default: "text-foreground",
	muted: "text-muted",
	subtle: "text-subtle",
	accent: "text-accent",
	danger: "text-danger",
} as const;

export type AppTextProps = TextProps & {
	className?: string;
	variant?: keyof typeof VARIANT_CLASSES;
	tone?: keyof typeof TONE_CLASSES;
};

/** Every piece of text goes through this so it gets Inter and the token colors. */
export function AppText({
	className,
	variant = "body",
	tone = "default",
	...props
}: AppTextProps) {
	return (
		<Text
			className={cn("font-sans", VARIANT_CLASSES[variant], TONE_CLASSES[tone], className)}
			{...props}
		/>
	);
}
