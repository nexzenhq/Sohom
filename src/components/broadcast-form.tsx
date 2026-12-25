import { useState } from "react";
import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import { TextField } from "@/components/ui/TextField";
import { useStrings } from "@/i18n";
import type { BroadcastDetails } from "@/services/listings";

const MAX_SERVINGS = 50;

interface BroadcastFormProps {
	initial: BroadcastDetails;
	/** Lowest allowed servings, e.g. how many were already claimed. */
	minServings: number;
	submitLabel: string;
	submitting: boolean;
	/** Shown instead of submitting, e.g. while waiting for GPS. */
	blocker?: string;
	onSubmit: (details: BroadcastDetails) => void;
	onCancel: () => void;
}

/** Title, details and servings for a new or edited broadcast. Owns only its draft. */
export const BroadcastForm = ({
	initial,
	minServings,
	submitLabel,
	submitting,
	blocker,
	onSubmit,
	onCancel,
}: BroadcastFormProps) => {
	const t = useStrings();
	const [title, setTitle] = useState(initial.title);
	const [description, setDescription] = useState(initial.description);
	const [servings, setServings] = useState(initial.servings);
	const lowest = Math.max(minServings, 1);

	const handleSubmit = () => onSubmit({ title, description, servings });

	return (
		<Card className="gap-5">
			<TextField
				label={t.form.title}
				icon="restaurant-outline"
				value={title}
				onChangeText={setTitle}
				placeholder={t.form.titlePlaceholder}
				maxLength={60}
				returnKeyType="next"
			/>

			<TextField
				label={t.form.details}
				icon="document-text-outline"
				value={description}
				onChangeText={setDescription}
				placeholder={t.form.detailsPlaceholder}
				maxLength={200}
				multiline
			/>

			<View className="gap-2">
				<AppText variant="label" tone="muted" className="px-1">
					{t.form.servings}
				</AppText>
				<View className="flex-row items-center gap-4">
					<IconButton
						icon="remove"
						accessibilityLabel={t.form.fewer}
						disabled={servings <= lowest}
						onPress={() => setServings((n) => Math.max(n - 1, lowest))}
					/>
					<AppText
						variant="title"
						className="min-w-10 text-center"
						accessibilityLiveRegion="polite"
					>
						{t.num(servings)}
					</AppText>
					<IconButton
						icon="add"
						accessibilityLabel={t.form.more}
						disabled={servings >= MAX_SERVINGS}
						onPress={() => setServings((n) => Math.min(n + 1, MAX_SERVINGS))}
					/>
				</View>
				{minServings > 0 ? (
					<AppText variant="caption" tone="subtle" className="px-1">
						{t.form.alreadyClaimed(minServings)}
					</AppText>
				) : null}
			</View>

			{blocker ? (
				<AppText variant="caption" tone="muted">
					{blocker}
				</AppText>
			) : null}

			<View className="flex-row gap-2">
				<Button className="flex-1" label={t.form.cancel} onPress={onCancel} />
				<Button
					className="flex-1"
					tone="primary"
					icon="checkmark"
					label={submitLabel}
					loading={submitting}
					disabled={Boolean(blocker)}
					onPress={handleSubmit}
				/>
			</View>
		</Card>
	);
};
