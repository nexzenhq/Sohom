import { useLocalSearchParams } from "expo-router";
import React from "react";

import { LiveMapView } from "@/components/live-map";

const ExploreScreen = () => {
	const { listingId, mode } = useLocalSearchParams<{
		listingId?: string;
		mode?: string;
	}>();

	return <LiveMapView initialListingId={listingId} initialMode={mode} />;
};

export default ExploreScreen;
