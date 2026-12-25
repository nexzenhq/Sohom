import { ScrollView, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Chip, ChipGroup } from "@/components/ui/Chip";
import { useIsOffline } from "@/hooks/useIsOffline";
import { useStrings } from "@/i18n";
import type { ListingFilter } from "@/lib/listing-display";
import { usePreferencesStore } from "@/stores/preferences-store";
import type { ExploreView } from "@/types/food";

const FILTERS: readonly ListingFilter[] = ["soon", "veg", "halal", "sealed"];

interface ExploreControlsProps {
	filters: ListingFilter[];
	onFiltersChange: (filters: ListingFilter[]) => void;
}

/** Map/list toggle (remembered per device), filter chips and an offline hint. */
export const ExploreControls = ({ filters, onFiltersChange }: ExploreControlsProps) => {
	const t = useStrings();
	const view = usePreferencesStore((s) => s.exploreView);
	const updatePreferences = usePreferencesStore((s) => s.updatePreferences);
	const isOffline = useIsOffline();

	const viewOptions: { value: ExploreView; label: string }[] = [
		{ value: "map", label: t.explore.map },
		{ value: "list", label: t.explore.list },
	];
	const filterLabel = (filter: ListingFilter) =>
		filter === "soon" ? t.explore.soon : t.tags[filter];
	const handleToggleFilter = (filter: ListingFilter) =>
		onFiltersChange(
			filters.includes(filter)
				? filters.filter((f) => f !== filter)
				: [...filters, filter],
		);

	return (
		<View className="gap-1">
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				contentContainerClassName="items-center gap-2"
			>
				<View className="rounded-full border border-border bg-card px-1.5">
					<ChipGroup
						options={viewOptions}
						value={view}
						onChange={(exploreView) => updatePreferences({ exploreView })}
						className="flex-nowrap"
					/>
				</View>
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
