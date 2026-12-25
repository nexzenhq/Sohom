import { useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { ExploreControls } from "@/components/explore-controls";
import { ExploreList } from "@/components/explore-list";
import { LiveMapView } from "@/components/live-map";
import { useListings } from "@/hooks/useListings";
import { useNow } from "@/hooks/useNow";
import { type ListingFilter, matchesFilters } from "@/lib/listing-display";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useSessionStore } from "@/stores/session-store";

/** Nearby meals as a map or a plain list (remembered per device), with shared filters. */
const ExploreScreen = () => {
	const { listingId, mode } = useLocalSearchParams<{
		listingId?: string;
		mode?: string;
	}>();
	const role = useSessionStore((s) => s.role);
	const view = usePreferencesStore((s) => s.exploreView);
	const { listings } = useListings();
	const now = useNow();
	const [filters, setFilters] = useState<ListingFilter[]>([]);

	const activeRole = mode === "looking" || mode === "serving" ? mode : role;
	const visible = listings.filter((item) => matchesFilters(item, filters, now));
	const controls = <ExploreControls filters={filters} onFiltersChange={setFilters} />;

	if (view === "list") {
		return (
			<ExploreList
				role={activeRole}
				listings={visible}
				initialListingId={listingId}
				controls={controls}
				hasFilters={filters.length > 0}
				onClearFilters={() => setFilters([])}
			/>
		);
	}

	return (
		<LiveMapView
			role={activeRole}
			listings={visible}
			initialListingId={listingId}
			controls={controls}
		/>
	);
};

export default ExploreScreen;
