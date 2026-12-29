import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useStrings } from "@/i18n";
import { useLocationStore } from "@/stores/location-store";

/** Asks for location where meals would be, since without it "no meals nearby" would be a guess. */
export const LocationPrompt = () => {
	const t = useStrings();
	const retry = useLocationStore((s) => s.retry);
	return (
		<Card className="gap-3">
			<AppText variant="headline">{t.map.locationOff}</AppText>
			<AppText variant="caption" tone="muted">
				{t.map.locationOffHint}
			</AppText>
			<Button
				fullWidth
				tone="primary"
				icon="navigate"
				label={t.map.allowLocation}
				onPress={retry}
			/>
		</Card>
	);
};
