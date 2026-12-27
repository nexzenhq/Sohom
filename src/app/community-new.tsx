import { useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { ChipGroup } from "@/components/ui/Chip";
import { IconButton } from "@/components/ui/IconButton";
import { Screen } from "@/components/ui/Screen";
import { TextField } from "@/components/ui/TextField";
import { useCommunity } from "@/hooks/useCommunity";
import { useStrings } from "@/i18n";
import { parsePartnerOrgs } from "@/lib/community";
import { POST_KINDS, type PostKind } from "@/types/community";

/** Composer for creating a help event, discussion, NGO collab campaign, or sponsor post. */
const NewCommunityPostScreen = () => {
	const router = useRouter();
	const t = useStrings();
	const { createPost, pending } = useCommunity();

	const [kind, setKind] = useState<PostKind>("help");
	const [title, setTitle] = useState("");
	const [body, setBody] = useState("");
	const [area, setArea] = useState("");
	const [whenLabel, setWhenLabel] = useState("");
	const [orgName, setOrgName] = useState("");
	const [partnersText, setPartnersText] = useState("");
	const [goalText, setGoalText] = useState("");
	const [ctaLabel, setCtaLabel] = useState("");
	const [ctaUrl, setCtaUrl] = useState("");

	const kindOptions = POST_KINDS.map((value) => ({
		value,
		label: t.community.kindLabel[value],
	}));

	const canSubmit = title.trim().length > 0 && body.trim().length > 0;

	const handleSubmit = () => {
		const parsedGoal = Number.parseInt(goalText.replace(/[^0-9]/g, ""), 10);
		createPost(
			{
				kind,
				title,
				body,
				area,
				whenLabel: kind === "help" || kind === "ngo_campaign" ? whenLabel : undefined,
				orgName: kind === "ngo_campaign" || kind === "sponsor" ? orgName : undefined,
				partnerOrgs: kind === "ngo_campaign" ? parsePartnerOrgs(partnersText) : undefined,
				fundingGoalBdt:
					kind === "ngo_campaign" && Number.isFinite(parsedGoal) && parsedGoal > 0
						? parsedGoal
						: undefined,
				ctaLabel: kind === "sponsor" ? ctaLabel : undefined,
				ctaUrl: kind === "sponsor" ? ctaUrl : undefined,
			},
			() => router.back(),
		);
	};

	return (
		<Screen role="none">
			<View className="min-h-11 flex-row items-center gap-3">
				<IconButton
					icon="chevron-back"
					accessibilityLabel={t.common.goBack}
					variant="card"
					onPress={() => router.back()}
				/>
				<AppText variant="headline" className="flex-1">
					{t.community.form.title}
				</AppText>
			</View>

			<Card className="gap-5">
				<View className="gap-1">
					<AppText variant="label" tone="muted" className="px-1">
						{t.community.form.postType}
					</AppText>
					<ChipGroup options={kindOptions} value={kind} onChange={setKind} />
				</View>

				<TextField
					label={t.community.form.headingLabel}
					icon="create-outline"
					value={title}
					onChangeText={setTitle}
					placeholder={t.community.form.headingPlaceholder}
					maxLength={90}
				/>

				<TextField
					label={t.community.form.bodyLabel}
					icon="document-text-outline"
					value={body}
					onChangeText={setBody}
					placeholder={t.community.form.bodyPlaceholder}
					maxLength={500}
					multiline
				/>

				<TextField
					label={t.community.form.areaLabel}
					icon="location-outline"
					value={area}
					onChangeText={setArea}
					placeholder={t.community.form.areaPlaceholder}
					maxLength={80}
				/>

				{kind === "help" || kind === "ngo_campaign" ? (
					<TextField
						label={t.community.form.whenLabel}
						icon="time-outline"
						value={whenLabel}
						onChangeText={setWhenLabel}
						placeholder={t.community.form.whenPlaceholder}
						maxLength={60}
					/>
				) : null}

				{kind === "ngo_campaign" || kind === "sponsor" ? (
					<TextField
						label={t.community.form.orgLabel}
						icon="business-outline"
						value={orgName}
						onChangeText={setOrgName}
						placeholder={t.community.form.orgPlaceholder}
						maxLength={60}
					/>
				) : null}

				{kind === "ngo_campaign" ? (
					<>
						<TextField
							label={t.community.form.partnersLabel}
							icon="people-outline"
							value={partnersText}
							onChangeText={setPartnersText}
							placeholder={t.community.form.partnersPlaceholder}
							maxLength={140}
						/>
						<TextField
							label={t.community.form.goalLabel}
							icon="cash-outline"
							value={goalText}
							onChangeText={setGoalText}
							placeholder={t.community.form.goalPlaceholder}
							keyboardType="number-pad"
							maxLength={9}
						/>
					</>
				) : null}

				{kind === "sponsor" ? (
					<>
						<TextField
							label={t.community.form.ctaLabel}
							icon="megaphone-outline"
							value={ctaLabel}
							onChangeText={setCtaLabel}
							placeholder={t.community.form.ctaPlaceholder}
							maxLength={40}
						/>
						<TextField
							label={t.community.form.ctaUrlLabel}
							icon="link-outline"
							value={ctaUrl}
							onChangeText={setCtaUrl}
							placeholder={t.community.form.ctaUrlPlaceholder}
							autoCapitalize="none"
							keyboardType="url"
							maxLength={160}
						/>
					</>
				) : null}

				{!canSubmit ? (
					<AppText variant="caption" tone="muted">
						{t.community.form.needFields}
					</AppText>
				) : null}

				<View className="flex-row gap-2">
					<Button
						className="flex-1"
						label={t.form.cancel}
						onPress={() => router.back()}
					/>
					<Button
						className="flex-1"
						tone="primary"
						icon="checkmark"
						label={t.community.form.submit}
						loading={pending.create}
						disabled={!canSubmit}
						onPress={handleSubmit}
					/>
				</View>
			</Card>
		</Screen>
	);
};

export default NewCommunityPostScreen;
