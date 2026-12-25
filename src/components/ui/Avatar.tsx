import { View } from "react-native";

import { cn } from "@/lib/cn";

import { Icon, Image } from "./styled";

export interface AvatarProps {
	uri: string | null;
	size?: "small" | "large";
	className?: string;
}

/** Round profile photo with a person icon fallback. */
export const Avatar = ({ uri, size = "small", className }: AvatarProps) => {
	return (
		<View
			className={cn(
				"items-center justify-center overflow-hidden rounded-full border border-border-strong bg-raised",
				size === "large" ? "size-24" : "size-11",
				className,
			)}
		>
			{uri ? (
				<Image source={{ uri }} contentFit="cover" className="size-full" />
			) : (
				<Icon
					name="person"
					size={size === "large" ? 40 : 20}
					colorClassName="accent-muted"
				/>
			)}
		</View>
	);
};
