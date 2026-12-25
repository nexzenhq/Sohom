import { Ionicons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { LinearGradient as ExpoLinearGradient } from "expo-linear-gradient";
import type { ComponentProps } from "react";
import { withUniwind } from "uniwind";

/**
 * Third-party components wrapped once so they accept `className`.
 * Never wrap react-native components; they support `className` already.
 */
export const Image = withUniwind(ExpoImage);
export const LinearGradient = withUniwind(ExpoLinearGradient);

/** Ionicons with `colorClassName="accent-*"` for token colors. */
export const Icon = withUniwind(Ionicons);
export type IconName = ComponentProps<typeof Ionicons>["name"];
