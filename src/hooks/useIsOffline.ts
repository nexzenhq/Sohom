import NetInfo from "@react-native-community/netinfo";
import { useEffect, useState } from "react";

/**
 * True when the phone has no network. Listings are on-device today, so this mainly
 * warns that map tiles won't load; it starts as online to avoid a false alarm.
 */
export const useIsOffline = () => {
	const [isOffline, setIsOffline] = useState(false);

	// oxlint-disable-next-line sohom/no-unreasoned-state-sync -- subscribes to the native network state
	useEffect(
		() => NetInfo.addEventListener((state) => setIsOffline(state.isConnected === false)),
		[],
	);

	return isOffline;
};
