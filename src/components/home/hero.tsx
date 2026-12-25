import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { cn } from "@/lib/cn";

export interface HeroProps {
	/** Plain first part of the headline, e.g. "Hello". */
	lead: string;
	/** Accent-colored part, e.g. the username. */
	highlight: string;
	/** Second headline line. */
	line: string;
	subtitle?: string;
	className?: string;
}

/** Big greeting over the role glow ("Hello Ansh / May I help you?" in the reference). */
export function Hero({ lead, highlight, line, subtitle, className }: HeroProps) {
	return (
		<View className={cn("gap-2.5 pt-4 pb-3", className)}>
			<AppText variant="display">
				{lead}{" "}
				<AppText variant="display" tone="accent">
					{highlight}
				</AppText>
				{"\n"}
				{line}
			</AppText>
			{subtitle ? (
				<AppText variant="body" tone="muted" className="max-w-[320px]">
					{subtitle}
				</AppText>
			) : null}
		</View>
	);
}
