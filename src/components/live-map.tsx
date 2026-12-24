import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { WebView, WebViewMessageEvent, WebViewProps } from 'react-native-webview';

import { NoticeBanner } from '@/components/NoticeBanner';
import { GlassButton, GlassCard } from '@/components/ui/glass';
import { BottomTabInset } from '@/constants/theme';
import { useAppState } from '@/context/app-context';
import { RADIUS_OPTIONS_KM, useListings } from '@/hooks/useListings';
import { useLocationTracking } from '@/hooks/useLocationTracking';
import { FoodListing } from '@/types/food';

type WebViewHandle = {
  injectJavaScript: (script: string) => void;
};

const OsmWebView = WebView as unknown as React.ComponentType<
  WebViewProps & { ref?: React.Ref<WebViewHandle> }
>;

const DEFAULT_LAT = 23.8103;
const DEFAULT_LNG = 90.4125;
const SYNC_THROTTLE_MS = 1200;

function buildLeafletHtml(initialLat: number, initialLng: number) {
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
      background: #0f172a;
    }
    .leaflet-control-attribution {
      font-size: 10px !important;
      background: rgba(15, 23, 42, 0.72) !important;
      color: #cbd5e1 !important;
    }
    .leaflet-control-attribution a {
      color: #7dd3fc !important;
    }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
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
        html: '<div style="width:' + s + 'px;height:' + s + 'px;border-radius:50%;background:' + color + ';border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.45);"></div>',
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
      var userColor = role === 'serving' ? '#34D399' : '#38BDF8';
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
        var pinColor = item.status === 'paused' ? '#94A3B8' : (item.serverName === username ? '#FBBF24' : '#34D399');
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
}

export interface LiveMapViewProps {
  initialListingId?: string;
  initialMode?: string;
}

export function LiveMapView({ initialListingId, initialMode }: LiveMapViewProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const webViewRef = useRef<WebViewHandle | null>(null);
  const { role, username, preferences, notice, showNotice, dismissNotice } = useAppState();
  const activeRole =
    initialMode === 'looking' || initialMode === 'serving' ? initialMode : role;
  const location = useLocationTracking();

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
  } = useListings({
    origin: location.coords,
    username,
    onNotice: showNotice,
  });

  const [webReady, setWebReady] = useState(false);
  const [selectedListingId, setSelectedListingId] = useState<string | null>(
    initialListingId ?? null
  );
  const [showPerfMonitor, setShowPerfMonitor] = useState(
    preferences.devPerfMonitorEnabled
  );
  const [syncCount, setSyncCount] = useState(0);
  const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);

  useEffect(() => {
    if (initialListingId) {
      setSelectedListingId(initialListingId);
    }
  }, [initialListingId]);

  useEffect(() => {
    setShowPerfMonitor(preferences.devPerfMonitorEnabled);
  }, [preferences.devPerfMonitorEnabled]);

  const lastSyncMsRef = useRef(0);
  const pendingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const htmlSource = useMemo(() => ({ html: buildLeafletHtml(DEFAULT_LAT, DEFAULT_LNG) }), []);

  const selectedListing: FoodListing | null = useMemo(
    () => listings.find((item) => item.id === selectedListingId) ?? null,
    [listings, selectedListingId]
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
    webViewRef.current?.injectJavaScript(`window.syncMapState && window.syncMapState(${serialized}); true;`);
    const now = Date.now();
    lastSyncMsRef.current = now;
    if (__DEV__) {
      setSyncCount((c) => c + 1);
      setLastSyncAt(now);
    }
  }, [webReady, location.coords, activeRole, username, listings]);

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
      if (msg.type === 'selectListing' && msg.id) {
        setSelectedListingId(msg.id);
      }
    } catch {
      // Ignore malformed bridge messages.
    }
  };

  const recenterMap = () => {
    if (!location.coords || !webReady) return;
    webViewRef.current?.injectJavaScript(
      `window.recenterMap && window.recenterMap(${location.coords.latitude}, ${location.coords.longitude}); true;`
    );
  };

  const handleQuickBroadcast = async () => {
    if (!location.coords) {
      showNotice('warning', 'Waiting for live GPS before broadcasting.');
      return;
    }
    const created = await createBroadcast({
      title: 'Hot Meal Portions',
      description: 'Freshly prepared servings ready for pickup.',
      servings: 5,
      serverName: username ?? 'admin',
      location: location.coords,
    });
    setSelectedListingId(created.id);
  };

  const permissionDenied = location.permission === 'denied';
  const statusLabel = permissionDenied
    ? 'Location permission denied'
    : location.isStale
      ? 'GPS signal stale'
      : location.isLoading
        ? 'Acquiring GPS fix...'
        : 'OpenStreetMap Live GPS';

  return (
    <View style={styles.container}>
      <OsmWebView
        ref={webViewRef}
        source={htmlSource}
        originWhitelist={['*']}
        javaScriptEnabled
        domStorageEnabled
        onLoadEnd={() => setWebReady(true)}
        onMessage={handleWebMessage}
        style={StyleSheet.absoluteFill}
      />

      {/* Top Glass Status Overlay */}
      <View style={[styles.topOverlay, { top: insets.top + 12 }]}>
        <NoticeBanner notice={notice} onDismiss={dismissNotice} />

        <GlassCard intensity={48}>
          <View style={styles.statusHeader}>
            <View style={styles.liveBadge}>
              <Pressable onPress={() => router.back()} hitSlop={8} style={styles.backBtn}>
                <Ionicons name="chevron-back" size={18} color="#F8FAFC" />
              </Pressable>
              <View
                style={[
                  styles.liveDot,
                  {
                    backgroundColor: permissionDenied
                      ? '#F87171'
                      : location.isStale
                        ? '#FBBF24'
                        : '#34D399',
                  },
                ]}
              />
              <Text style={styles.statusTitle}>{statusLabel}</Text>
            </View>
            <View style={styles.headerRight}>
              {__DEV__ ? (
                <Pressable
                  onPress={() => setShowPerfMonitor((v) => !v)}
                  style={styles.devChip}>
                  <Text style={styles.devChipText}>DEV</Text>
                </Pressable>
              ) : null}
              {activeRole ? (
                <View
                  style={[
                    styles.roleChip,
                    {
                      borderColor: activeRole === 'serving' ? '#34D399' : '#38BDF8',
                      backgroundColor:
                        activeRole === 'serving' ? 'rgba(52,211,153,0.18)' : 'rgba(56,189,248,0.18)',
                    },
                  ]}>
                  <Text style={styles.roleChipText}>
                    {activeRole === 'serving' ? 'Serving Food' : 'Looking for Food'}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>

          {location.isLoading ? (
            <View style={styles.loadingRow}>
              <ActivityIndicator size="small" color="#38BDF8" />
              <Text style={styles.coordText}>Loading OpenStreetMap & GPS coordinates...</Text>
            </View>
          ) : permissionDenied ? (
            <View style={styles.deniedBox}>
              <Text style={styles.coordText}>
                Enable Android location permission to view your live position.
              </Text>
              <GlassButton onPress={location.retry} selected accentColor="#38BDF8">
                <View style={styles.retryRow}>
                  <Ionicons name="refresh" size={16} color="#F8FAFC" />
                  <Text style={styles.retryText}>Grant Permission</Text>
                </View>
              </GlassButton>
            </View>
          ) : location.coords ? (
            <View style={styles.metaStack}>
              <Text style={styles.coordText}>
                Lat: {location.coords.latitude.toFixed(5)}  •  Lng:{' '}
                {location.coords.longitude.toFixed(5)}  •  ±{Math.round(location.accuracy ?? 0)}m
              </Text>
              <View style={styles.radiusRow}>
                {RADIUS_OPTIONS_KM.map((km) => (
                  <Pressable
                    key={km}
                    onPress={() => setRadiusKm(km)}
                    style={[
                      styles.radiusChip,
                      radiusKm === km && styles.radiusChipActive,
                    ]}>
                    <Text style={styles.radiusText}>{km} km</Text>
                  </Pressable>
                ))}
                <Text style={styles.countText}>{listings.length} nearby</Text>
              </View>
            </View>
          ) : null}

          {__DEV__ && showPerfMonitor ? (
            <Text style={styles.perfText}>
              Syncs: {syncCount} • Last:{' '}
              {lastSyncAt ? new Date(lastSyncAt).toLocaleTimeString() : '—'} • Stale:{' '}
              {String(location.isStale)}
            </Text>
          ) : null}
        </GlassCard>
      </View>

      {/* Pin-tap Detail Sheet or Server Broadcast Controls */}
      <View style={[styles.bottomOverlay, { bottom: insets.bottom + BottomTabInset + 12 }]}>
        {selectedListing ? (
          <GlassCard intensity={52}>
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleWrap}>
                <Text style={styles.sheetTitle}>{selectedListing.title}</Text>
                <Text style={styles.sheetSub}>
                  by {selectedListing.serverName} •{' '}
                  {selectedListing.distanceKm !== undefined
                    ? `${selectedListing.distanceKm.toFixed(2)} km away`
                    : 'nearby'}{' '}
                  • {selectedListing.remainingServings}/{selectedListing.servings} left
                </Text>
              </View>
              <Pressable onPress={() => setSelectedListingId(null)} hitSlop={8}>
                <Ionicons name="close" size={20} color="#94A3B8" />
              </Pressable>
            </View>
            <Text style={styles.sheetDesc}>{selectedListing.description}</Text>

            <View style={styles.sheetActions}>
              {selectedListing.serverName === username ? (
                <>
                  <Pressable
                    disabled={isBusy}
                    onPress={() => extendBroadcast(selectedListing.id)}
                    style={styles.actionPill}>
                    <Text style={styles.actionPillText}>+30m</Text>
                  </Pressable>
                  <Pressable
                    disabled={isBusy}
                    onPress={() =>
                      togglePauseBroadcast(
                        selectedListing.id,
                        selectedListing.status !== 'paused'
                      )
                    }
                    style={styles.actionPill}>
                    <Text style={styles.actionPillText}>
                      {selectedListing.status === 'paused' ? 'Resume' : 'Pause'}
                    </Text>
                  </Pressable>
                </>
              ) : (
                <Pressable
                  disabled={isBusy || selectedListing.status !== 'active'}
                  onPress={() => claimListing(selectedListing.id, username ?? 'guest')}
                  style={[styles.actionPill, styles.actionPillPrimary]}>
                  <Text style={styles.actionPillText}>
                    {selectedListing.status === 'active' ? 'Claim 1 Serving' : 'Unavailable'}
                  </Text>
                </Pressable>
              )}
            </View>
          </GlassCard>
        ) : activeRole === 'serving' ? (
          <GlassCard intensity={48}>
            <View style={styles.sheetHeader}>
              <View style={styles.sheetTitleWrap}>
                <Text style={styles.sheetTitle}>
                  {activeBroadcast ? activeBroadcast.title : 'Server Broadcast'}
                </Text>
                <Text style={styles.sheetSub}>
                  {activeBroadcast
                    ? `${activeBroadcast.remainingServings}/${activeBroadcast.servings} servings • ${activeBroadcast.status}`
                    : 'Share food at your live GPS location'}
                </Text>
              </View>
              {activeBroadcast ? (
                <View style={styles.inlineBtns}>
                  <Pressable
                    disabled={isBusy}
                    onPress={() => extendBroadcast(activeBroadcast.id)}
                    style={styles.actionPill}>
                    <Text style={styles.actionPillText}>+30m</Text>
                  </Pressable>
                  <Pressable
                    disabled={isBusy}
                    onPress={() =>
                      togglePauseBroadcast(
                        activeBroadcast.id,
                        activeBroadcast.status !== 'paused'
                      )
                    }
                    style={styles.actionPill}>
                    <Text style={styles.actionPillText}>
                      {activeBroadcast.status === 'paused' ? 'Resume' : 'Pause'}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  disabled={isBusy}
                  onPress={handleQuickBroadcast}
                  style={[styles.actionPill, styles.actionPillPrimary]}>
                  <Text style={styles.actionPillText}>Broadcast</Text>
                </Pressable>
              )}
            </View>
          </GlassCard>
        ) : null}
      </View>

      {/* Floating Recenter Glass Button */}
      <View
        style={[
          styles.fabWrap,
          {
            bottom:
              insets.bottom +
              BottomTabInset +
              (selectedListing || activeRole === 'serving' ? 148 : 16),
          },
        ]}>
        <Pressable onPress={recenterMap} style={styles.fab}>
          <Ionicons name="locate" size={24} color="#F8FAFC" />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#090D16',
  },
  topOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
    gap: 8,
  },
  bottomOverlay: {
    position: 'absolute',
    left: 16,
    right: 16,
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  devChip: {
    borderWidth: 1,
    borderColor: 'rgba(251,191,36,0.55)',
    backgroundColor: 'rgba(251,191,36,0.16)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  devChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#FDE68A',
  },
  liveBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    width: 28,
    height: 28,
    borderRadius: 10,
    backgroundColor: 'rgba(255,255,255,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liveDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  statusTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  roleChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  roleChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  metaStack: {
    gap: 8,
  },
  coordText: {
    fontSize: 13,
    color: '#CBD5E1',
  },
  radiusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  radiusChip: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  radiusChipActive: {
    borderColor: '#38BDF8',
    backgroundColor: 'rgba(56,189,248,0.22)',
  },
  radiusText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  countText: {
    marginLeft: 'auto',
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  perfText: {
    marginTop: 8,
    fontSize: 11,
    color: '#FDE68A',
  },
  deniedBox: {
    gap: 12,
  },
  retryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  retryText: {
    color: '#F8FAFC',
    fontWeight: '700',
    fontSize: 14,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  sheetTitleWrap: {
    flex: 1,
    gap: 2,
  },
  sheetTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  sheetSub: {
    fontSize: 12,
    color: '#94A3B8',
  },
  sheetDesc: {
    marginTop: 6,
    fontSize: 13,
    color: '#CBD5E1',
  },
  sheetActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  inlineBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  actionPill: {
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.24)',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  actionPillPrimary: {
    borderColor: '#34D399',
    backgroundColor: 'rgba(52,211,153,0.24)',
  },
  actionPillText: {
    color: '#F8FAFC',
    fontSize: 12,
    fontWeight: '700',
  },
  fabWrap: {
    position: 'absolute',
    right: 16,
  },
  fab: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(15, 23, 42, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
  },
});
