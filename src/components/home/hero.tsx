import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";

export interface HeroProps {
	/** Plain first part of the headline, e.g. "Hello". */
	lead: string;
	/** Accent-colored part, e.g. the username. */
	highlight: string;
	/** Second headline line. */
	line: string;
	subtitle?: string;
}

/** Big greeting over the role glow ("Hello Ansh / May I help you?" in the reference). */
export function Hero({ lead, highlight, line, subtitle }: HeroProps) {
	return (
		<View className="gap-3 pt-10 pb-14">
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
