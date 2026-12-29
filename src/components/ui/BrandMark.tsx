import { View } from "react-native";

import { cn } from "@/lib/cn";

import { Image } from "./styled";

const SIZE_CLASSES = {
	default: {
		box: "size-9 rounded-[11px] p-1 dark:p-0",
		// Compensate for the bottom drop-shadow padding baked into main_icon.png.
		image: "translate-y-[6px] scale-[1.25]",
	},
	large: {
		box: "size-16 rounded-[20px] p-2 dark:p-0",
		image: "translate-y-[11px] scale-[1.25]",
	},
} as const;

export interface BrandMarkProps {
	size?: keyof typeof SIZE_CLASSES;
	className?: string;
}

/**
 * Sohom pin mark (`assets/images/main_icon.png`).
 * The asset is white on transparent, so light mode sets it on a deep forest tile for contrast.
 */
export const BrandMark = ({ size = "default", className }: BrandMarkProps) => {
	const styles = SIZE_CLASSES[size];
	return (
		<View
			className={cn(
				"items-center justify-center overflow-hidden bg-foreground dark:bg-transparent",
				styles.box,
				className,
			)}
		>
			<Image
				className={cn("size-full", styles.image)}
				contentFit="contain"
				source={require("@/assets/images/main_icon.png")}
				accessible={false}
			/>
		</View>
	);
};
