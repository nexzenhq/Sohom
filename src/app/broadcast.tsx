import { type Href, useLocalSearchParams, useRouter } from "expo-router";
import { View } from "react-native";

import { BroadcastForm } from "@/components/broadcast-form";
import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import { Screen } from "@/components/ui/Screen";
import { useListings } from "@/hooks/useListings";
import { useStrings } from "@/i18n";
import { type BroadcastDetails, isLive } from "@/services/listings";
import { useLocationStore } from "@/stores/location-store";
import { selectUsername, useSessionStore } from "@/stores/session-store";

const NEW_BROADCAST: BroadcastDetails = {
	title: "",
	description: "",
	servings: 5,
	tags: [],
};

/** Post a new meal, or edit your live one with `?id=`. Leaves with back on save or cancel. */
const BroadcastScreen = () => {
	const { id } = useLocalSearchParams<{ id?: string }>();
	const router = useRouter();
	const t = useStrings();
	const username = useSessionStore(selectUsername);
	const coords = useLocationStore((s) => s.coords);
	const { currentBroadcast, createBroadcast, updateBroadcast, pending } = useListings();

	const editing =
		id && currentBroadcast?.id === id && isLive(currentBroadcast)
			? currentBroadcast
			: null;

	const header = (
		<View className="min-h-11 flex-row items-center gap-3">
			<IconButton
				icon="chevron-back"
				accessibilityLabel={t.common.goBack}
				variant="card"
				onPress={() => router.back()}
			/>
			<AppText variant="headline">{id ? t.form.editTitle : t.form.newTitle}</AppText>
		</View>
	);

	if (!username || (id && !editing)) {
		return (
			<Screen role="serving">
				{header}
				<Card className="mt-6 gap-4">
					<AppText variant="callout" tone="muted">
						{username ? t.form.notFound : t.profile.signedOutHint}
					</AppText>
					<Button
						tone="primary"
						icon="home-outline"
						label={t.common.goBack}
						onPress={() => router.replace("/" as Href)}
					/>
				</Card>
			</Screen>
		);
	}

	const handleSubmit = (details: BroadcastDetails) => {
		if (editing) {
			updateBroadcast(editing.id, details, () => router.back());
			return;
		}
		if (!coords) return;
		createBroadcast(
			{ ...details, serverName: username, location: coords },
			{ onSuccess: () => router.back() },
		);
	};

	return (
		<Screen role="serving">
			{header}
			<BroadcastForm
				key={editing?.id ?? "new"}
				initial={editing ? { ...editing, tags: editing.tags ?? [] } : NEW_BROADCAST}
				minServings={editing ? editing.servings - editing.remainingServings : 0}
				submitLabel={editing ? t.form.save : t.form.post}
				submitting={editing ? pending.edit : pending.create}
				blocker={!editing && !coords ? t.form.needGps : undefined}
				onSubmit={handleSubmit}
				onCancel={() => router.back()}
			/>
		</Screen>
	);
};

export default BroadcastScreen;
