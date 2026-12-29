import { Pressable, ScrollView, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { Icon, type IconName } from "@/components/ui/styled";
import { useIsOffline } from "@/hooks/useIsOffline";
import { useStrings } from "@/i18n";
import { cn } from "@/lib/cn";
import type { ListingFilter } from "@/lib/listing-display";
import { usePreferencesStore } from "@/stores/preferences-store";
import type { ExploreView } from "@/types/food";

const FILTERS: readonly ListingFilter[] = ["soon", "veg", "halal", "sealed"];

/** Minimal icon-only iOS oval toggle between Map and List views. */
export const ExploreViewToggle = () => {
	const t = useStrings();
	const view = usePreferencesStore((s) => s.exploreView);
	const updatePreferences = usePreferencesStore((s) => s.updatePreferences);

	const options: readonly { value: ExploreView; label: string; icon: IconName }[] = [
		{ value: "map", label: t.explore.map, icon: "map-outline" },
		{ value: "list", label: t.explore.list, icon: "list-outline" },
	];

	return (
		<View className="h-11 flex-row items-center gap-0.5 overflow-hidden rounded-[22px] border border-border bg-card p-1">
			{options.map((opt) => {
				const active = opt.value === view;
				return (
					<Pressable
						key={opt.value}
						accessibilityRole="tab"
						accessibilityLabel={opt.label}
						accessibilityState={{ selected: active }}
						onPress={() => updatePreferences({ exploreView: opt.value })}
						className={cn(
							"h-9 w-11 items-center justify-center overflow-hidden rounded-[18px] active:opacity-75",
							active && "bg-accent",
						)}
					>
						<Icon
							name={opt.icon}
							size={18}
							colorClassName={active ? "accent-accent-foreground" : "accent-muted"}
						/>
					</Pressable>
				);
			})}
		</View>
	);
};

interface ExploreControlsProps {
	filters: ListingFilter[];
	onFiltersChange: (filters: ListingFilter[]) => void;
}

/** Food filter chips and an offline hint shared by the map and list views. */
export const ExploreControls = ({ filters, onFiltersChange }: ExploreControlsProps) => {
	const t = useStrings();
	const view = usePreferencesStore((s) => s.exploreView);
	const updatePreferences = usePreferencesStore((s) => s.updatePreferences);
	const isOffline = useIsOffline();

	const filterLabel = (filter: ListingFilter) =>
		filter === "soon" ? t.explore.soon : t.tags[filter];
	const handleToggleFilter = (filter: ListingFilter) =>
		onFiltersChange(
			filters.includes(filter)
				? filters.filter((f) => f !== filter)
				: [...filters, filter],
		);

	return (
		<View className="gap-1.5">
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				contentContainerClassName="items-center gap-2"
			>
				{FILTERS.map((filter) => (
					<Chip
						key={filter}
						label={filterLabel(filter)}
						selected={filters.includes(filter)}
						onPress={() => handleToggleFilter(filter)}
					/>
				))}
			</ScrollView>

			{isOffline ? (
				<View className="gap-2 rounded-3xl border border-border bg-card p-3">
					<AppText variant="caption" className="text-warning">
						{t.explore.offline}
					</AppText>
					{view === "map" ? (
						<Button
							size="compact"
							icon="list-outline"
							label={t.explore.useList}
							onPress={() => updatePreferences({ exploreView: "list" })}
						/>
					) : null}
				</View>
			) : null}
		</View>
	);
};
