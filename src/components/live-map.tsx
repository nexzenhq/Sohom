import { useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, WebViewMessageEvent, WebViewProps } from "react-native-webview";

import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { IconButton } from "@/components/ui/IconButton";
import { RoleScope } from "@/components/ui/Screen";
import { RADIUS_OPTIONS_KM, useListings } from "@/hooks/useListings";
import { COLORS, ROLE_THEMES, roleKey } from "@/lib/design-tokens";
import { cn } from "@/lib/cn";
import { useLocationStore } from "@/stores/location-store";
import { useNoticeStore } from "@/stores/notice-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { selectUsername, useSessionStore } from "@/stores/session-store";
import { FoodListing } from "@/types/food";

type WebViewHandle = {
	injectJavaScript: (script: string) => void;
};

const OsmWebView = WebView as unknown as React.ComponentType<
	WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

const DEFAULT_LAT = 23.8103;
const DEFAULT_LNG = 90.4125;
const SYNC_THROTTLE_MS = 1200;
const RADIUS_CHIPS = RADIUS_OPTIONS_KM.map((km) => ({ value: km, label: `${km} km` }));

/** Pin colors used inside the Leaflet page. */
const PIN_COLORS = {
	looking: ROLE_THEMES.looking.accent,
	serving: ROLE_THEMES.serving.accent,
	none: ROLE_THEMES.none.accent,
	paused: COLORS.paused,
};

const buildLeafletHtml = (initialLat: number, initialLng: number) => {
	return `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      background: ${COLORS.screen};
    }
    /* Darken the OSM tiles so the map matches the app's dark UI. */
    .leaflet-tile-pane {
      filter: invert(1) hue-rotate(180deg) brightness(0.85) contrast(0.9) saturate(0.6);
    }
    .leaflet-control-attribution {
      font-size: 10px !important;
      background: ${COLORS.screen}b8 !important;
      color: ${COLORS.muted} !important;
    }
    .leaflet-control-attribution a {
      color: ${COLORS.foreground} !important;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var PIN_COLORS = ${JSON.stringify(PIN_COLORS)};
    var map = L.map('map', { zoomControl: false }).setView([${initialLat}, ${initialLng}], 15);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);

    var userMarker = null;
    var accuracyCircle = null;
    var spotMarkers = [];
    var hasCentered = false;

    function createPin(color, size) {
      var s = size || 18;
      var half = Math.round(s / 2);
      return L.divIcon({
        className: 'custom-pin',
        html: '<div style="width:' + s + 'px;height:' + s + 'px;border-radius:50%;background:' + color + ';border:3px solid ${COLORS.foreground};box-shadow:0 2px 8px ${COLORS.pinShadow};"></div>',
        iconSize: [s, s],
        iconAnchor: [half, half]
      });
    }

    window.syncMapState = function(payload) {
      if (!payload || !payload.coords) return;
      var lat = payload.coords.latitude;
      var lng = payload.coords.longitude;
      var accuracy = payload.coords.accuracy || 35;
      var role = payload.role || '';
      var username = payload.username || '';
      var userColor = PIN_COLORS[role] || PIN_COLORS.none;
      var roleLabel = role === 'serving' ? 'Serving Food' : (role === 'looking' ? 'Looking for Food' : 'Live GPS');

      if (!userMarker) {
        userMarker = L.marker([lat, lng], { icon: createPin(userColor, 20) }).addTo(map);
      } else {
        userMarker.setLatLng([lat, lng]);
        userMarker.setIcon(createPin(userColor, 20));
      }
      userMarker.bindPopup((username ? username + ' (You)' : 'Your Live Location') + ' - ' + roleLabel);

      var radius = Math.max(accuracy, 35);
      if (!accuracyCircle) {
        accuracyCircle = L.circle([lat, lng], {
          radius: radius,
          color: userColor,
          fillColor: userColor,
          fillOpacity: 0.16,
          weight: 2
        }).addTo(map);
      } else {
        accuracyCircle.setLatLng([lat, lng]);
        accuracyCircle.setRadius(radius);
        accuracyCircle.setStyle({ color: userColor, fillColor: userColor });
      }

      spotMarkers.forEach(function(m) { map.removeLayer(m); });
      spotMarkers = [];

      var list = payload.listings || [];
      list.forEach(function(item) {
        var pinColor = item.status === 'paused' ? PIN_COLORS.paused : (item.serverName === username ? PIN_COLORS.serving : PIN_COLORS.looking);
        var m = L.marker([item.location.latitude, item.location.longitude], { icon: createPin(pinColor, 16) }).addTo(map);
        m.on('click', function() {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'selectListing', id: item.id }));
          }
        });
        spotMarkers.push(m);
      });

      if (!hasCentered) {
        map.setView([lat, lng], 15);
        hasCentered = true;
      }
    };

    window.recenterMap = function(lat, lng) {
      map.flyTo([lat, lng], 16, { duration: 0.6 });
    };
  </script>
</body>
</html>`;
};

export interface LiveMapViewProps {
	initialListingId?: string;
	initialMode?: string;
}

export const LiveMapView = ({ initialListingId, initialMode }: LiveMapViewProps) => {
	const router = useRouter();
	const insets = useSafeAreaInsets();
	const webViewRef = useRef<WebViewHandle | null>(null);
	const role = useSessionStore((s) => s.role);
	const username = useSessionStore(selectUsername);
	const perfMonitorPref = usePreferencesStore((s) => s.devPerfMonitorEnabled);
	const showNotice = useNoticeStore((s) => s.showNotice);
	const activeRole =
		initialMode === "looking" || initialMode === "serving" ? initialMode : role;
	const location = useLocationStore();

	const {
		listings,
		activeBroadcast,
		radiusKm,
		isBusy,
		setRadiusKm,
		createBroadcast,
		extendBroadcast,
		togglePauseBroadcast,
		claimListing,
	} = useListings();

	const [webReady, setWebReady] = useState(false);
	const [selectedListingId, setSelectedListingId] = useState<string | null>(
		initialListingId ?? null,
	);
	const [showPerfMonitor, setShowPerfMonitor] = useState(perfMonitorPref);
	const [syncCount, setSyncCount] = useState(0);
	const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);

	// Re-sync local state when the route param or preference changes, during render
	// rather than in an effect (https://react.dev/learn/you-might-not-need-an-effect).
	const [prevInitialListingId, setPrevInitialListingId] = useState(initialListingId);
	if (initialListingId !== prevInitialListingId) {
		setPrevInitialListingId(initialListingId);
		if (initialListingId) setSelectedListingId(initialListingId);
	}

	const [prevPerfPref, setPrevPerfPref] = useState(perfMonitorPref);
	if (perfMonitorPref !== prevPerfPref) {
		setPrevPerfPref(perfMonitorPref);
		setShowPerfMonitor(perfMonitorPref);
	}

	const lastSyncMsRef = useRef(0);
	const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const htmlSource = useMemo(
		() => ({ html: buildLeafletHtml(DEFAULT_LAT, DEFAULT_LNG) }),
		[],
	);

	const selectedListing: FoodListing | null = useMemo(
		() => listings.find((item) => item.id === selectedListingId) ?? null,
		[listings, selectedListingId],
	);

	const flushSync = useCallback(() => {
		if (!webReady || !location.coords) return;
		const payload = {
			coords: location.coords,
			role: activeRole,
			username,
			listings: listings.map((item) => ({
				id: item.id,
				location: item.location,
				status: item.status,
				serverName: item.serverName,
			})),
		};
		const serialized = JSON.stringify(payload);
		webViewRef.current?.injectJavaScript(
			`window.syncMapState && window.syncMapState(${serialized}); true;`,
		);
		const now = Date.now();
		lastSyncMsRef.current = now;
		if (__DEV__) {
			setSyncCount((c) => c + 1);
			setLastSyncAt(now);
		}
	}, [webReady, location.coords, activeRole, username, listings]);

	// oxlint-disable-next-line sohom/no-unreasoned-state-sync -- pushes location and listings into the Leaflet WebView, throttled
	useEffect(() => {
		if (!webReady || !location.coords) return;
		const now = Date.now();
		const elapsed = now - lastSyncMsRef.current;

		if (elapsed >= SYNC_THROTTLE_MS) {
			if (pendingTimerRef.current) {
				clearTimeout(pendingTimerRef.current);
				pendingTimerRef.current = null;
			}
			flushSync();
			return;
		}

		if (pendingTimerRef.current) clearTimeout(pendingTimerRef.current);
		pendingTimerRef.current = setTimeout(() => {
			pendingTimerRef.current = null;
			flushSync();
		}, SYNC_THROTTLE_MS - elapsed);

		return () => {
			if (pendingTimerRef.current) {
				clearTimeout(pendingTimerRef.current);
				pendingTimerRef.current = null;
			}
		};
	}, [webReady, location.coords, listings, role, username, flushSync]);

	const handleWebMessage = (event: WebViewMessageEvent) => {
		try {
			const msg = JSON.parse(event.nativeEvent.data) as { type?: string; id?: string };
			if (msg.type === "selectListing" && msg.id) {
				setSelectedListingId(msg.id);
			}
		} catch {
			// Ignore malformed bridge messages.
		}
	};

	const handleRecenter = () => {
		if (!location.coords || !webReady) return;
		webViewRef.current?.injectJavaScript(
			`window.recenterMap && window.recenterMap(${location.coords.latitude}, ${location.coords.longitude}); true;`,
		);
	};

	const handleQuickBroadcast = async () => {
		if (!location.coords) {
			showNotice("warning", "Waiting for live GPS before broadcasting.");
			return;
		}
		const created = await createBroadcast({
			title: "Hot Meal Portions",
			description: "Freshly prepared servings ready for pickup.",
			servings: 5,
			serverName: username ?? "admin",
			location: location.coords,
		});
		setSelectedListingId(created.id);
	};

	const permissionDenied = location.permission === "denied";
	const status = permissionDenied
		? { label: "Location is off", dot: "bg-danger" }
		: location.isStale
			? { label: "GPS signal is weak", dot: "bg-warning" }
			: location.isLoading
				? { label: "Finding you...", dot: "bg-subtle" }
				: { label: "Live location", dot: "bg-success" };
	const showServingControls = !selectedListing && activeRole === "serving";

	return (
		<RoleScope role={roleKey(activeRole)}>
			<View className="flex-1 bg-screen">
				<View className="absolute inset-0">
					<OsmWebView
						ref={webViewRef}
						source={htmlSource}
						originWhitelist={["*"]}
						javaScriptEnabled
						domStorageEnabled
						onLoadEnd={() => setWebReady(true)}
						onMessage={handleWebMessage}
						style={{ flex: 1, backgroundColor: COLORS.screen }}
					/>
				</View>

				{/* Top bar: back, live status, radius */}
				<View className="absolute inset-x-4 gap-2" style={{ top: insets.top + 8 }}>
					<View className="flex-row items-center gap-2">
						<IconButton
							icon="chevron-back"
							accessibilityLabel="Go back"
							variant="card"
							onPress={() => router.back()}
						/>
						<View className="min-h-11 flex-1 flex-row items-center gap-2.5 rounded-full border border-border bg-card px-4">
							<View className={cn("size-2 rounded-full", status.dot)} />
							<AppText
								variant="callout"
								className="flex-1 font-sans-medium"
								numberOfLines={1}
							>
								{status.label}
							</AppText>
							{location.coords ? (
								<AppText variant="caption" tone="subtle">
									±{Math.round(location.accuracy ?? 0)} m
								</AppText>
							) : null}
						</View>
						{__DEV__ ? (
							<IconButton
								icon="speedometer-outline"
								accessibilityLabel="Toggle perf monitor"
								variant="card"
								onPress={() => setShowPerfMonitor((v) => !v)}
							/>
						) : null}
					</View>

					{location.coords ? (
						<View className="flex-row items-center gap-2 self-start rounded-full border border-border bg-card pr-4 pl-1.5">
							<ChipGroup options={RADIUS_CHIPS} value={radiusKm} onChange={setRadiusKm} />
							<AppText variant="caption" tone="muted">
								{listings.length} nearby
							</AppText>
						</View>
					) : null}

					{location.isLoading ? (
						<Card className="flex-row items-center gap-3 py-4">
							<ActivityIndicator size="small" colorClassName="accent-accent" />
							<AppText variant="callout" tone="muted">
								Loading the map and your location...
							</AppText>
						</Card>
					) : permissionDenied ? (
						<Card className="gap-3">
							<AppText variant="headline">Location is off</AppText>
							<AppText variant="caption" tone="muted">
								Allow location access to see meals around you.
							</AppText>
							<Button
								tone="primary"
								icon="navigate"
								label="Allow location"
								onPress={location.retry}
							/>
						</Card>
					) : null}

					{__DEV__ && showPerfMonitor ? (
						<View className="self-start rounded-2xl bg-card px-3 py-2">
							<AppText variant="label" className="text-warning">
								Syncs: {syncCount} · Last:{" "}
								{lastSyncAt ? new Date(lastSyncAt).toLocaleTimeString() : "none"} · Stale:{" "}
								{String(location.isStale)}
							</AppText>
						</View>
					) : null}
				</View>

				{/* Bottom: recenter button above the listing sheet or serving controls */}
				<View
					pointerEvents="box-none"
					className="absolute inset-x-4 gap-3"
					style={{ bottom: insets.bottom + 16 }}
				>
					<IconButton
						icon="locate"
						accessibilityLabel="Center on my location"
						variant="card"
						size="large"
						onPress={handleRecenter}
						className="self-end"
					/>

					{selectedListing ? (
						<Card className="gap-4">
							<View className="flex-row items-start gap-3">
								<View className="flex-1 gap-1">
									<AppText variant="headline">{selectedListing.title}</AppText>
									<AppText variant="caption" tone="muted">
										by {selectedListing.serverName} ·{" "}
										{selectedListing.distanceKm !== undefined
											? `${selectedListing.distanceKm.toFixed(1)} km away`
											: "nearby"}{" "}
										· {selectedListing.remainingServings}/{selectedListing.servings} left
									</AppText>
								</View>
								<IconButton
									icon="close"
									accessibilityLabel="Close"
									onPress={() => setSelectedListingId(null)}
								/>
							</View>
							{selectedListing.description ? (
								<AppText variant="callout" tone="muted">
									{selectedListing.description}
								</AppText>
							) : null}

							{selectedListing.serverName === username ? (
								<View className="flex-row gap-2">
									<Button
										className="flex-1"
										icon={selectedListing.status === "paused" ? "play" : "pause"}
										label={selectedListing.status === "paused" ? "Resume" : "Pause"}
										disabled={isBusy}
										onPress={() =>
											togglePauseBroadcast(
												selectedListing.id,
												selectedListing.status !== "paused",
											)
										}
									/>
									<Button
										className="flex-1"
										icon="time-outline"
										label="+30 min"
										disabled={isBusy}
										onPress={() => extendBroadcast(selectedListing.id)}
									/>
								</View>
							) : (
								<Button
									fullWidth
									tone="primary"
									icon="hand-left-outline"
									label={
										selectedListing.status === "active"
											? "Claim 1 serving"
											: "Not available"
									}
									disabled={isBusy || selectedListing.status !== "active"}
									onPress={() => claimListing(selectedListing.id, username ?? "guest")}
								/>
							)}
						</Card>
					) : null}

					{showServingControls ? (
						<Card className="gap-4">
							<View className="gap-1">
								<AppText variant="headline">
									{activeBroadcast ? activeBroadcast.title : "Share a meal here"}
								</AppText>
								<AppText variant="caption" tone="muted">
									{activeBroadcast
										? `${activeBroadcast.remainingServings}/${activeBroadcast.servings} servings · ${activeBroadcast.status}`
										: "Broadcast 5 servings at your live location."}
								</AppText>
							</View>
							{activeBroadcast ? (
								<View className="flex-row gap-2">
									<Button
										className="flex-1"
										icon={activeBroadcast.status === "paused" ? "play" : "pause"}
										label={activeBroadcast.status === "paused" ? "Resume" : "Pause"}
										disabled={isBusy}
										onPress={() =>
											togglePauseBroadcast(
												activeBroadcast.id,
												activeBroadcast.status !== "paused",
											)
										}
									/>
									<Button
										className="flex-1"
										icon="time-outline"
										label="+30 min"
										disabled={isBusy}
										onPress={() => extendBroadcast(activeBroadcast.id)}
									/>
								</View>
							) : (
								<Button
									fullWidth
									tone="primary"
									icon="radio-outline"
									label="Start broadcast"
									loading={isBusy}
									onPress={handleQuickBroadcast}
								/>
							)}
						</Card>
					) : null}
				</View>
			</View>
		</RoleScope>
	);
};
