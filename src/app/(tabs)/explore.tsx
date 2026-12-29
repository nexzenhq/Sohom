import { useLocalSearchParams } from "expo-router";
import { useState } from "react";

import { ExploreControls } from "@/components/explore-controls";
import { ExploreList } from "@/components/explore-list";
import { LiveMapView } from "@/components/live-map";
import { useListings } from "@/hooks/useListings";
import { useNow } from "@/hooks/useNow";
import { type ListingFilter, matchesFilters } from "@/lib/listing-display";
import { usePreferencesStore } from "@/stores/preferences-store";
import {
	selectAccountType,
	selectUsername,
	useSessionStore,
} from "@/stores/session-store";
import { accountRole } from "@/types/food";

/**
 * Explore tab, scoped strictly to the user's account type:
 * General accounts see nearby meals from hosts; Host accounts manage only their own live spot.
 */
const ExploreScreen = () => {
	const { listingId, mode, nonce } = useLocalSearchParams<{
		listingId?: string;
		mode?: string;
		nonce?: string;
	}>();
	const isAuthenticated = useSessionStore((s) => s.session !== null);
	const accountType = useSessionStore(selectAccountType);
	const username = useSessionStore(selectUsername);
	const view = usePreferencesStore((s) => s.exploreView);
	const { listings } = useListings();
	const now = useNow();
	const [filters, setFilters] = useState<ListingFilter[]>([]);

	const derivedRole = isAuthenticated ? accountRole(accountType) : "looking";
	const activeRole = mode === "looking" || mode === "serving" ? mode : derivedRole;
	const isHost = activeRole === "serving";
	const initialListingId = !isHost && listingId ? listingId : undefined;

	const visible = isHost
		? listings.filter((item) => item.serverName === username)
		: listings.filter(
				(item) => item.serverName !== username && matchesFilters(item, filters, now),
			);

	const controls = isHost ? null : (
		<ExploreControls filters={filters} onFiltersChange={setFilters} />
	);

	if (view === "list") {
		return (
			<ExploreList
				role={activeRole}
				listings={visible}
				initialListingId={initialListingId}
				resetKey={nonce}
				controls={controls}
				hasFilters={!isHost && filters.length > 0}
				onClearFilters={() => setFilters([])}
			/>
		);
	}

	return (
		<LiveMapView
			role={activeRole}
			listings={visible}
			initialListingId={initialListingId}
			resetKey={nonce}
			controls={controls}
		/>
	);
};

export default ExploreScreen;
