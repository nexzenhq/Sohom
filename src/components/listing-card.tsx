import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type Href, useRouter } from "expo-router";
import { Linking, Share, View } from "react-native";

import { BroadcastActions } from "@/components/broadcast-actions";
import { AppText } from "@/components/ui/AppText";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import { useListings } from "@/hooks/useListings";
import { useNow } from "@/hooks/useNow";
import { useStrings } from "@/i18n";
import {
	canSeeExactSpot,
	directionsUrl,
	isExpiringSoon,
	minutesLeft,
	waitingPins,
} from "@/lib/listing-display";
import { adminApi } from "@/services/admin";
import { isLive } from "@/services/listings";
import { useNoticeStore } from "@/stores/notice-store";
import {
	selectAdminActive,
	selectUsername,
	useSessionStore,
} from "@/stores/session-store";
import type { FoodListing } from "@/types/food";

/** Time left (amber when ending soon) and food tags, as small badges. */
export const ListingBadges = ({ listing }: { listing: FoodListing }) => {
	const t = useStrings();
	const now = useNow();
	const live = isLive(listing);

	return (
		<View className="flex-row flex-wrap gap-1.5">
			<Badge
				label={live ? t.timeLeft(minutesLeft(listing, now)) : t.status.expired}
				tone={!live ? "danger" : isExpiringSoon(listing, now) ? "warning" : "neutral"}
				dot
			/>
			{listing.tags?.map((tag) => (
				<Badge key={tag} label={t.tags[tag]} tone="accent" />
			))}
		</View>
	);
};

/** Server's way into the handoff screen, with how many pickups are still waiting. */
export const ConfirmPickupButton = ({ listing }: { listing: FoodListing }) => {
	const t = useStrings();
	const router = useRouter();
	const waiting = listing.claims.filter((c) => c.pickedUpAt === null).length;
	if (waiting === 0) return null;
	return (
		<Button
			fullWidth
			tone="primary"
			icon="checkmark-done-outline"
			label={`${t.handoff.confirm} · ${t.handoff.waiting(waiting)}`}
			onPress={() => router.push({ pathname: "/handoff", params: { id: listing.id } })}
		/>
	);
};

/** Opens Google Maps directions to a pickup spot, or explains why it couldn't. */
export const useOpenDirections = () => {
	const t = useStrings();
	const showNotice = useNoticeStore((s) => s.showNotice);
	return (listing: FoodListing) =>
		Linking.openURL(directionsUrl(listing.location)).catch(() =>
			showNotice("error", t.notice.cantOpenMaps),
		);
};

/** Shares a short invite without any location, so the spot stays private. */
export const useShareListing = () => {
	const t = useStrings();
	return (listing: FoodListing) => {
		const timeLeft = t.timeLeft(minutesLeft(listing, Date.now()));
		void Share.share({
			message: t.claim.shareMessage(listing.title, listing.remainingServings, timeLeft),
		});
	};
};

interface ListingCardProps {
	listing: FoodListing;
	onClose?: () => void;
}

/**
 * One listing with the actions that fit the viewer: the server gets broadcast controls,
 * a claimer gets directions and cancel, everyone else sees the approximate area and Claim.
 */
export const ListingCard = ({ listing, onClose }: ListingCardProps) => {
	const t = useStrings();
	const router = useRouter();
	const queryClient = useQueryClient();
	const username = useSessionStore(selectUsername);
	const isAdmin = useSessionStore(selectAdminActive);
	const showNotice = useNoticeStore((s) => s.showNotice);
	const openDirections = useOpenDirections();
	const shareListing = useShareListing();
	const adminRemoveMutation = useMutation({
		mutationFn: () => adminApi.deleteListing(listing.id),
		onSuccess: () => {
			showNotice("info", t.admin.listingRemoved);
			void queryClient.invalidateQueries({ queryKey: ["listings"] });
			onClose?.();
		},
		onError: () => showNotice("error", t.notice.actionFailed),
	});
	const {
		pending,
		claimListing,
		cancelClaim,
		extendBroadcast,
		renewBroadcast,
		togglePauseBroadcast,
		expireBroadcastNow,
	} = useListings();

	const isMine = listing.serverName === username;
	const myPins = waitingPins(listing, username);
	const openBroadcastForm = (id?: string) =>
		router.push({ pathname: "/broadcast", params: id ? { id } : {} });

	return (
		<Card className="gap-3">
			<View className="flex-row items-start gap-2">
				<View className="flex-1 gap-1">
					<AppText variant="headline">{listing.title}</AppText>
					<AppText variant="caption" tone="muted">
						{[
							t.map.by(listing.serverName),
							listing.distanceKm !== undefined
								? t.kmAway(listing.distanceKm.toFixed(1))
								: t.common.nearby,
							t.map.portions(listing.remainingServings, listing.servings),
						].join(" · ")}
					</AppText>
				</View>
				<View className="flex-row items-center gap-1.5">
					{isLive(listing) ? (
						<IconButton
							icon="share-social-outline"
							accessibilityLabel={t.claim.share}
							onPress={() => shareListing(listing)}
						/>
					) : null}
					{onClose ? (
						<IconButton
							icon="close"
							accessibilityLabel={t.common.close}
							onPress={onClose}
						/>
					) : null}
				</View>
			</View>

			<ListingBadges listing={listing} />

			{listing.description ? (
				<AppText variant="callout" tone="muted">
					{listing.description}
				</AppText>
			) : null}

			{isMine ? (
				<>
					<BroadcastActions
						broadcast={listing}
						pending={pending}
						onTogglePause={() =>
							togglePauseBroadcast(listing.id, listing.status !== "paused")
						}
						onExtend={() => extendBroadcast(listing.id)}
						onEdit={() => openBroadcastForm(listing.id)}
						onRenew={() => renewBroadcast(listing.id)}
						onEnd={() => expireBroadcastNow(listing.id)}
						onStartNew={() => openBroadcastForm()}
					/>
					<ConfirmPickupButton listing={listing} />
				</>
			) : myPins.length > 0 && username ? (
				<View className="gap-2">
					<View className="flex-row flex-wrap items-center gap-2">
						<Badge label={t.claim.youClaimed(myPins.length)} tone="success" dot />
						<AppText variant="callout" className="font-sans-semibold">
							{myPins.map((pin) => t.handoff.pin(pin)).join(" · ")}
						</AppText>
					</View>
					<Button
						fullWidth
						tone="primary"
						icon="qr-code-outline"
						label={t.handoff.showCode}
						onPress={() =>
							router.push({ pathname: "/pickup-code", params: { id: listing.id } })
						}
					/>
					<View className="flex-row gap-2">
						<Button
							className="flex-1 px-3"
							icon="navigate-outline"
							label={t.claim.directions}
							onPress={() => openDirections(listing)}
						/>
						<Button
							className="flex-1 px-3"
							tone="danger"
							icon="close-circle-outline"
							label={t.claim.cancel}
							loading={pending.unclaim}
							onPress={() => cancelClaim(listing.id)}
						/>
					</View>
				</View>
			) : (
				<View className="gap-2">
					{!canSeeExactSpot(listing, username) ? (
						<AppText variant="caption" tone="subtle">
							{t.explore.approxArea}
						</AppText>
					) : null}
					{username ? (
						<Button
							fullWidth
							tone="primary"
							icon="hand-left-outline"
							label={listing.status === "active" ? t.map.claim : t.map.notAvailable}
							loading={pending.claim}
							disabled={listing.status !== "active"}
							onPress={() => claimListing(listing.id)}
						/>
					) : (
						<Button
							fullWidth
							tone="primary"
							icon="log-in-outline"
							label={t.map.signInToClaim}
							onPress={() => router.navigate("/" as Href)}
						/>
					)}
				</View>
			)}

			{isAdmin ? (
				<Button
					tone="danger"
					size="compact"
					icon="trash-outline"
					label={t.admin.removeListingAdmin}
					loading={adminRemoveMutation.isPending}
					onPress={() => adminRemoveMutation.mutate()}
				/>
			) : null}
		</Card>
	);
};
