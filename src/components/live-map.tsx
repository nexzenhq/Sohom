import { useRouter } from "expo-router";
import React, {
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { ActivityIndicator, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { WebView, WebViewMessageEvent, WebViewProps } from "react-native-webview";

import { BroadcastActions } from "@/components/broadcast-actions";
import { ExploreViewToggle } from "@/components/explore-controls";
import { ConfirmPickupButton, ListingCard } from "@/components/listing-card";
import { LocationPrompt } from "@/components/location-prompt";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { IconButton } from "@/components/ui/IconButton";
import { RoleScope } from "@/components/ui/Screen";
import { SwipeSheet } from "@/components/ui/SwipeSheet";
import { RADIUS_OPTIONS_KM, useListings } from "@/hooks/useListings";
import { useStrings } from "@/i18n";
import { cn } from "@/lib/cn";
import {
	getColors,
	getRoleTheme,
	roleKey,
	type ThemeMode,
	useThemeMode,
} from "@/lib/design-tokens";
import { APPROX_RADIUS_M, canSeeExactSpot, displayLocation } from "@/lib/listing-display";
import { selectNeedsLocation, useLocationStore } from "@/stores/location-store";
import { usePreferencesStore } from "@/stores/preferences-store";
import { selectUsername, useSessionStore } from "@/stores/session-store";
import type { FoodListing, FoodRole } from "@/types/food";

type WebViewHandle = {
	injectJavaScript: (script: string) => void;
};

const OsmWebView = WebView as unknown as React.ComponentType<
	WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

const DEFAULT_LAT = 23.8103;
const DEFAULT_LNG = 90.4125;
const SYNC_THROTTLE_MS = 1200;

const buildLeafletHtml = (initialLat: number, initialLng: number, mode: ThemeMode) => {
	const colors = getColors(mode);
	const pinColors = {
		looking: getRoleTheme("looking", mode).accent,
		serving: getRoleTheme("serving", mode).accent,
		none: getRoleTheme("none", mode).accent,
		paused: colors.paused,
	};
	const tileFilter =
		mode === "dark"
			? "filter: invert(1) hue-rotate(180deg) brightness(0.82) contrast(0.92) saturate(0.55);"
			: "filter: saturate(0.88) contrast(1.02);";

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
      background: ${colors.screen};
    }
    .leaflet-tile-pane {
      ${tileFilter}
    }
    .leaflet-control-attribution {
      font-size: 10px !important;
      background: ${colors.card}d8 !important;
      color: ${colors.muted} !important;
    }
    .leaflet-control-attribution a {
      color: ${colors.foreground} !important;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var PIN_COLORS = ${JSON.stringify(pinColors)};
    var APPROX_RADIUS_M = ${APPROX_RADIUS_M};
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
        html: '<div style="width:' + s + 'px;height:' + s + 'px;border-radius:50%;background:' + color + ';border:3px solid ${colors.card};box-shadow:0 2px 8px ${colors.pinShadow};"></div>',
        iconSize: [s, s],
        iconAnchor: [half, half]
      });
    }

    // A plate with a fork and knife, so meals never look like the "you" dot.
    function createMealPin(color) {
      return L.divIcon({
        className: 'custom-pin',
        html: '<div style="width:32px;height:32px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border-radius:50%;background:' + color + ';border:3px solid ${colors.card};box-shadow:0 2px 8px ${colors.pinShadow};"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${colors.card}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 3v5a3 3 0 0 0 6 0V3M7 3v18M19 21v-7h-3V8c0-3 1.5-5 3-5z"/></svg></div>',
        iconSize: [32, 32],
        iconAnchor: [16, 16]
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
      var labels = payload.labels || {};
      var roleLabel = (role && labels.roles[role]) || labels.liveGps;

      if (!userMarker) {
        userMarker = L.marker([lat, lng], { icon: createPin(userColor, 20) }).addTo(map);
      } else {
        userMarker.setLatLng([lat, lng]);
        userMarker.setIcon(createPin(userColor, 20));
      }
      userMarker.bindPopup((username ? username + ' ' + labels.you : labels.yourLocation) + ' - ' + roleLabel);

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
        var at = [item.location.latitude, item.location.longitude];
        var select = function() {
          if (window.ReactNativeWebView) {
            window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'selectListing', id: item.id }));
          }
        };
        // Others' meals show as an approximate area; the exact spot unlocks after claiming.
        if (item.approx) {
          var area = L.circle(at, { radius: APPROX_RADIUS_M, color: pinColor, fillColor: pinColor, fillOpacity: 0.14, weight: 1.5 }).addTo(map);
          area.on('click', select);
          spotMarkers.push(area);
        }
        var m = L.marker(at, { icon: createMealPin(pinColor) }).addTo(map);
        m.on('click', select);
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
	role: FoodRole;
	/** Already filtered listings to pin. */
	listings: FoodListing[];
	initialListingId?: string;
	/** Changes on explicit navigation from Home so stale selection sheets dismiss. */
	resetKey?: string;
	/** Filter chips and offline hint, shown under the status bar. */
	controls: ReactNode;
}

/** Leaflet map in a WebView with the listing sheet and serving controls on top. */
export const LiveMapView = ({
	role: activeRole,
	listings,
	initialListingId,
	resetKey,
	controls,
}: LiveMapViewProps) => {
	const router = useRouter();
	const insets = useSafeAreaInsets();
	const t = useStrings();
	const mode = useThemeMode();
	const colors = getColors(mode);
	const webViewRef = useRef<WebViewHandle | null>(null);
	const username = useSessionStore(selectUsername);
	const perfMonitorPref = usePreferencesStore((s) => s.devPerfMonitorEnabled);
	const location = useLocationStore();

	const {
		listings: allListings,
		currentBroadcast,
		radiusKm,
		pending,
		setRadiusKm,
		extendBroadcast,
		renewBroadcast,
		togglePauseBroadcast,
		expireBroadcastNow,
	} = useListings();
	const radiusChips = RADIUS_OPTIONS_KM.map((km) => ({ value: km, label: t.km(km) }));

	const [webReady, setWebReady] = useState(false);
	const [selectedListingId, setSelectedListingId] = useState<string | null>(
		initialListingId ?? null,
	);
	const [showPerfMonitor, setShowPerfMonitor] = useState(perfMonitorPref);
	const [syncCount, setSyncCount] = useState(0);
	const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);

	// Re-sync local state when the route param, role, or preference changes, during render
	// rather than in an effect (https://react.dev/learn/you-might-not-need-an-effect).
	const [prevInitialListingId, setPrevInitialListingId] = useState(initialListingId);
	const [prevRole, setPrevRole] = useState(activeRole);
	const [prevResetKey, setPrevResetKey] = useState(resetKey);
	if (
		initialListingId !== prevInitialListingId ||
		activeRole !== prevRole ||
		resetKey !== prevResetKey
	) {
		setPrevInitialListingId(initialListingId);
		setPrevRole(activeRole);
		setPrevResetKey(resetKey);
		setSelectedListingId(initialListingId ?? null);
	}

	const [prevPerfPref, setPrevPerfPref] = useState(perfMonitorPref);
	if (perfMonitorPref !== prevPerfPref) {
		setPrevPerfPref(perfMonitorPref);
		setShowPerfMonitor(perfMonitorPref);
	}

	const [prevMode, setPrevMode] = useState(mode);
	if (mode !== prevMode) {
		setPrevMode(mode);
		setWebReady(false);
	}

	const lastSyncMsRef = useRef(0);
	const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	const htmlSource = useMemo(
		() => ({ html: buildLeafletHtml(DEFAULT_LAT, DEFAULT_LNG, mode) }),
		[mode],
	);

	const selectedListing: FoodListing | null = useMemo(
		// Look in every listing, so a filter never hides the one you opened.
		() => allListings.find((item) => item.id === selectedListingId) ?? null,
		[allListings, selectedListingId],
	);

	const flushSync = useCallback(() => {
		if (!webReady || !location.coords) return;
		const payload = {
			coords: location.coords,
			role: activeRole,
			username,
			listings: listings.map((item) => ({
				id: item.id,
				location: displayLocation(item, username),
				approx: !canSeeExactSpot(item, username),
				status: item.status,
				serverName: item.serverName,
			})),
			// Popup copy for the Leaflet page, in the user's language.
			labels: {
				roles: { looking: t.role.looking, serving: t.role.serving },
				you: t.map.you,
				yourLocation: t.map.yourLocation,
				liveGps: t.map.liveGps,
			},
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
	}, [webReady, location.coords, activeRole, username, listings, t]);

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
	}, [webReady, location.coords, listings, username, flushSync]);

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

	const openBroadcastForm = (id?: string) =>
		router.push({ pathname: "/broadcast", params: id ? { id } : {} });

	const needsLocation = selectNeedsLocation(location);
	const status = needsLocation
		? { label: t.map.locationOff, dot: "bg-danger" }
		: location.isLoading
			? { label: t.map.finding, dot: "bg-subtle" }
			: { label: t.map.live, dot: "bg-success" };
	const isHost = activeRole === "serving";
	const activeSheetListing = isHost ? null : selectedListing;
	const showServingControls = isHost;

	return (
		<RoleScope role={roleKey(activeRole)}>
			<View className="flex-1 bg-screen">
				<View className="absolute inset-0">
					<OsmWebView
						key={mode}
						ref={webViewRef}
						source={htmlSource}
						originWhitelist={["*"]}
						javaScriptEnabled
						domStorageEnabled
						onLoadEnd={() => setWebReady(true)}
						onMessage={handleWebMessage}
						style={{ flex: 1, backgroundColor: colors.screen }}
					/>
				</View>

				{/* Top bar: live status, Map/List toggle, radius, and food filters */}
				<View className="absolute inset-x-4 gap-2" style={{ top: insets.top + 8 }}>
					<View className="flex-row items-center gap-2">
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
						<ExploreViewToggle />
						{__DEV__ ? (
							<IconButton
								icon="speedometer-outline"
								accessibilityLabel={t.map.togglePerf}
								variant="card"
								onPress={() => setShowPerfMonitor((v) => !v)}
							/>
						) : null}
					</View>

					{!isHost && location.coords ? (
						<View className="flex-row items-center gap-2 self-start rounded-full border border-border bg-card pr-4 pl-1.5">
							<ChipGroup options={radiusChips} value={radiusKm} onChange={setRadiusKm} />
							<AppText variant="caption" tone="muted">
								{t.map.nearbyCount(listings.length)}
							</AppText>
						</View>
					) : null}

					{controls}

					{location.isLoading ? (
						<Card className="flex-row items-center gap-3 py-4">
							<ActivityIndicator size="small" colorClassName="accent-accent" />
							<AppText variant="callout" tone="muted">
								{t.map.loading}
							</AppText>
						</Card>
					) : needsLocation ? (
						<LocationPrompt />
					) : null}

					{__DEV__ && showPerfMonitor ? (
						<View className="self-start rounded-2xl bg-card px-3 py-2">
							<AppText variant="label" className="text-warning">
								Syncs: {syncCount} · Last:{" "}
								{lastSyncAt ? new Date(lastSyncAt).toLocaleTimeString() : "none"}
							</AppText>
						</View>
					) : null}
				</View>

				{/* Bottom: recenter button above the listing sheet or serving controls */}
				<View
					pointerEvents="box-none"
					className="absolute inset-x-4 gap-3"
					style={{ bottom: Math.max(insets.bottom, 12) + 74 }}
				>
					<IconButton
						icon="locate"
						accessibilityLabel={t.map.centerOnMe}
						variant="card"
						size="large"
						onPress={handleRecenter}
						className="self-end"
					/>

					{activeSheetListing ? (
						<SwipeSheet
							key={activeSheetListing.id}
							handleLabel={t.map.swipeToClose}
							onDismiss={() => setSelectedListingId(null)}
						>
							<ListingCard
								listing={activeSheetListing}
								onClose={() => setSelectedListingId(null)}
							/>
						</SwipeSheet>
					) : null}

					{showServingControls ? (
						<Card className="gap-3.5">
							<View className="gap-1">
								<AppText variant="headline">
									{currentBroadcast ? currentBroadcast.title : t.map.shareHere}
								</AppText>
								<AppText variant="caption" tone="muted">
									{currentBroadcast
										? t.map.summary(
												currentBroadcast.remainingServings,
												currentBroadcast.servings,
												t.status[currentBroadcast.status],
											)
										: t.map.shareHereHint}
								</AppText>
							</View>
							{currentBroadcast ? (
								<>
									<BroadcastActions
										broadcast={currentBroadcast}
										pending={pending}
										onTogglePause={() =>
											togglePauseBroadcast(
												currentBroadcast.id,
												currentBroadcast.status !== "paused",
											)
										}
										onExtend={() => extendBroadcast(currentBroadcast.id)}
										onEdit={() => openBroadcastForm(currentBroadcast.id)}
										onRenew={() => renewBroadcast(currentBroadcast.id)}
										onEnd={() => expireBroadcastNow(currentBroadcast.id)}
										onStartNew={() => openBroadcastForm()}
									/>
									<ConfirmPickupButton listing={currentBroadcast} />
								</>
							) : (
								<Button
									fullWidth
									tone="primary"
									icon="add"
									label={t.map.startBroadcast}
									onPress={() => openBroadcastForm()}
								/>
							)}
						</Card>
					) : null}
				</View>
			</View>
		</RoleScope>
	);
};
