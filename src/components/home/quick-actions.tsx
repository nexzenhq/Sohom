import { View } from "react-native";

import { IconButton } from "@/components/ui/IconButton";

interface QuickActionsProps {
	onOpenMap: () => void;
	onOpenProfile: () => void;
	onRefresh: () => void;
}

/** Pill of icon shortcuts (the upload / camera / mic pill in the reference). */
export function QuickActions({ onOpenMap, onOpenProfile, onRefresh }: QuickActionsProps) {
	return (
		<View className="flex-row items-center justify-around rounded-full border border-border bg-card px-2 py-1">
			<IconButton
				icon="map-outline"
				accessibilityLabel="Open map"
				variant="ghost"
				onPress={onOpenMap}
			/>
			<IconButton
				icon="person-outline"
				accessibilityLabel="Open profile"
				variant="ghost"
				onPress={onOpenProfile}
			/>
			<IconButton
				icon="refresh"
				accessibilityLabel="Refresh"
				variant="ghost"
				onPress={onRefresh}
			/>
		</View>
	);
}
