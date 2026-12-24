import { useLocalSearchParams } from 'expo-router';
import React from 'react';

import { LiveMapView } from '@/components/live-map';

export default function ExploreScreen() {
  const { listingId, mode } = useLocalSearchParams<{
    listingId?: string;
    mode?: string;
  }>();

  return <LiveMapView initialListingId={listingId} initialMode={mode} />;
}
