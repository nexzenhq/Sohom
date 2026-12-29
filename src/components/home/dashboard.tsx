import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo } from "react";
import { View } from "react-native";

import { ActiveBroadcastCard } from "@/components/home/active-broadcast-card";
import { Hero } from "@/components/home/hero";
import { MoreCard } from "@/components/home/more-card";
import { MyPickupsCard } from "@/components/home/my-pickups-card";
import { QuickNearbyCard } from "@/components/home/quick-nearby-card";
import { LocationPrompt } from "@/components/location-prompt";
import { Card } from "@/components/ui/Card";
import { LoadError } from "@/components/ui/LoadError";
import { StatRow } from "@/components/ui/StatRow";
import { useListings } from "@/hooks/useListings";
import { useStrings } from "@/i18n";
import { isLive } from "@/services/listings";
import { selectNeedsLocation, useLocationStore } from "@/stores/location-store";
import {
	selectAccountType,
	selectUsername,
	useSessionStore,
} from "@/stores/session-store";

/**
 * Signed-in home view, tailored to the user's account type:
 * General accounts see their pickups and nearby meals; Host accounts see their shared meal and stats.
 */
export const Dashboard = () => {
	const router = useRouter();
	const t = useStrings();
	const accountType = useSessionStore(selectAccountType);
	const isHost = accountType === "host";
	const username = useSessionStore(selectUsername);
	const isLocating = useLocationStore((s) => s.isLoading);
	const needsLocation = useLocationStore(selectNeedsLocation);
	const {
		listings,
		currentBroadcast,
		myClaims,
		stats,
		isLoadingNearby,
		nearbyFailed,
		broadcastFailed,
		radiusKm,
		pending,
		refresh,
		setRadiusKm,
		extendBroadcast,
		renewBroadcast,
		togglePauseBroadcast,
		cancelClaim,
		expireBroadcastNow,
	} = useListings();

	useFocusEffect(
		useCallback(() => {
			refresh();
		}, [refresh]),
	);

	const otherActiveListings = useMemo(
		() =>
			listings.filter((item) => item.status === "active" && item.serverName !== username),
		[listings, username],
	);
	const liveMeal = currentBroadcast && isLive(currentBroadcast) ? currentBroadcast : null;
	const platesLeft = liveMeal?.remainingServings ?? 0;
	const toCollect =
		currentBroadcast?.claims.filter((claim) => claim.pickedUpAt === null).length ?? 0;
	const heroLine = isHost
		? liveMeal
			? t.home.heroLine.sharing
			: t.home.heroLine.serving
		: otherActiveListings.length > 0
			? t.home.heroLine.looking
			: nearbyFailed || needsLocation || isLocating || isLoadingNearby
				? t.home.heroLine.searching
				: t.home.heroLine.quiet;

	const openExploreListing = (listingId: string) =>
		router.navigate({
			pathname: "/explore",
			params: { mode: "", listingId, nonce: String(Date.now()) },
		});

	const openBroadcastForm = (id?: string) =>
		router.push({ pathname: "/broadcast", params: id ? { id } : {} });

	return (
		<View className="gap-3">
			<Hero
				lead={t.home.hello}
				highlight={username ?? t.home.there}
				line={heroLine}
				className="pt-1 pb-1"
			/>

			{isHost ? (
				<>
					<Card className="px-4 py-3.5">
						<StatRow
							stats={[
								{ label: t.profile.mealsShared, value: t.num(stats.mealsShared) },
								{ label: t.home.platesLeft, value: t.num(platesLeft) },
								{ label: t.home.toCollect, value: t.num(toCollect) },
							]}
						/>
					</Card>

					{broadcastFailed ? (
						<LoadError onRetry={refresh} />
					) : (
						<ActiveBroadcastCard
							broadcast={currentBroadcast}
							pending={pending}
							onTogglePause={(b) => togglePauseBroadcast(b.id, b.status !== "paused")}
							onExtend={(b) => extendBroadcast(b.id)}
							onEdit={(b) => openBroadcastForm(b.id)}
							onRenew={(b) => renewBroadcast(b.id)}
							onEnd={(b) => expireBroadcastNow(b.id)}
							onStart={() => openBroadcastForm()}
						/>
					)}
				</>
			) : (
				<>
					{myClaims.length > 0 && username ? (
						<MyPickupsCard
							claims={myClaims}
							pending={pending}
							onOpen={(item) => openExploreListing(item.id)}
							onCancel={(item) => cancelClaim(item.id)}
						/>
					) : null}

					{needsLocation ? (
						<LocationPrompt />
					) : nearbyFailed ? (
						<LoadError onRetry={refresh} />
					) : (
						<QuickNearbyCard
							listings={otherActiveListings.slice(0, 3)}
							radiusKm={radiusKm}
							isLocating={isLocating}
							isLoading={isLoadingNearby}
							onRadiusChange={setRadiusKm}
							onOpenListing={(item) => openExploreListing(item.id)}
						/>
					)}
				</>
			)}

			<MoreCard />
		</View>
	);
};
