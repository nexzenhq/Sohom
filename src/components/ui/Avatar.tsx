import { View } from "react-native";

import { cn } from "@/lib/cn";

import { Icon, Image } from "./styled";

const SIZE_CLASSES = {
	xs: ["size-8", 16],
	small: ["size-11", 20],
	large: ["size-24", 40],
} as const;

export interface AvatarProps {
	uri: string | null;
	size?: keyof typeof SIZE_CLASSES;
	className?: string;
}

/** Round profile photo with a person icon fallback. */
export const Avatar = ({ uri, size = "small", className }: AvatarProps) => {
	const [boxClass, iconSize] = SIZE_CLASSES[size];
	return (
		<View
			className={cn(
				"items-center justify-center overflow-hidden rounded-full border border-border-strong bg-raised",
				boxClass,
				className,
			)}
		>
			{uri ? (
				<Image source={{ uri }} contentFit="cover" className="size-full" />
			) : (
				<Icon name="person" size={iconSize} colorClassName="accent-muted" />
			)}
		</View>
	);
};
