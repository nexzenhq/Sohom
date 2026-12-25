import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { RoleScope } from "@/components/ui/Screen";
import { Icon, type IconName } from "@/components/ui/styled";
import type { FoodRole, Role } from "@/types/food";

const ROLE_TILES: Record<Role, { title: string; icon: IconName }> = {
	looking: { title: "Find free meals near you", icon: "search" },
	serving: { title: "Share a meal from where you are", icon: "fast-food-outline" },
};

interface RoleTileProps {
	role: Role;
	currentRole: FoodRole;
	onSelect: (role: Role) => void;
	className?: string;
}

/**
 * One tappable mode tile, tinted with its own role color so each mode is recognizable
 * even when another role is active.
 */
export function RoleTile({ role, currentRole, onSelect, className }: RoleTileProps) {
	const tile = ROLE_TILES[role];
	const selected = currentRole === role;

	return (
		<RoleScope role={role}>
			<Card
				onPress={() => onSelect(role)}
				accessibilityLabel={`${tile.title}. Opens the map.`}
				selected={selected}
				className={className}
			>
				<View className="flex-1 justify-between gap-6">
					<View className="gap-2">
						{selected ? <Badge label="Current" tone="accent" dot /> : null}
						<AppText variant="body" className="font-sans-medium">
							{tile.title}
						</AppText>
					</View>
					<View className="size-11 items-center justify-center rounded-full bg-well">
						<Icon name={tile.icon} size={19} colorClassName="accent-accent" />
					</View>
				</View>
			</Card>
		</RoleScope>
	);
}
