import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { RoleScope } from "@/components/ui/Screen";
import { Icon, type IconName } from "@/components/ui/styled";
import { useStrings } from "@/i18n";
import { cn } from "@/lib/cn";
import type { FoodRole, Role } from "@/types/food";

const ROLE_TILES: Record<
	Role,
	{ titleKey: "lookingTile" | "servingTile"; icon: IconName }
> = {
	looking: { titleKey: "lookingTile", icon: "search" },
	serving: { titleKey: "servingTile", icon: "fast-food-outline" },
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
export const RoleTile = ({ role, currentRole, onSelect, className }: RoleTileProps) => {
	const t = useStrings();
	const tile = ROLE_TILES[role];
	const title = t.home[tile.titleKey];
	const selected = currentRole === role;

	return (
		<RoleScope role={role}>
			<Card
				onPress={() => onSelect(role)}
				accessibilityLabel={t.home.opensMap(title)}
				selected={selected}
				className={cn("p-4", className)}
			>
				<View className="grow justify-between gap-4">
					<View className="gap-1.5">
						{selected ? <Badge label={t.home.current} tone="accent" dot /> : null}
						<AppText variant="body" className="font-sans-medium">
							{title}
						</AppText>
					</View>
					<View className="size-10 items-center justify-center rounded-full bg-well">
						<Icon name={tile.icon} size={18} colorClassName="accent-accent" />
					</View>
				</View>
			</Card>
		</RoleScope>
	);
};
