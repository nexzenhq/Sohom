import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { cn } from "@/lib/cn";

export interface HeroProps {
	/** Plain first part of the headline, e.g. "Hello". */
	lead: string;
	/** Accent-colored part, e.g. the username. */
	highlight: string;
	line: string;
	subtitle?: string;
	className?: string;
}

/** Compact two-line greeting over the role glow. */
export const Hero = ({ lead, highlight, line, subtitle, className }: HeroProps) => {
	return (
		<View className={cn("gap-1.5 pt-2 pb-1", className)}>
			<AppText variant="display">
				{lead}{" "}
				<AppText variant="display" tone="accent">
					{highlight}
				</AppText>
				{"\n"}
				{line}
			</AppText>
			{subtitle ? (
				<AppText variant="callout" tone="muted" className="max-w-[340px]">
					{subtitle}
				</AppText>
			) : null}
		</View>
	);
};
