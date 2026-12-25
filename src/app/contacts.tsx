import { useRouter } from "expo-router";
import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import { ListRow } from "@/components/ui/ListRow";
import { Screen } from "@/components/ui/Screen";
import { Icon } from "@/components/ui/styled";
import { useDial } from "@/hooks/useDial";
import { useStrings } from "@/i18n";
import { HELP_CONTACTS, PLACEHOLDER_PHONE } from "@/lib/help-contacts";

/** Emergency and helpful local numbers, each one tap to call. */
const ContactsScreen = () => {
	const router = useRouter();
	const t = useStrings();
	const dial = useDial();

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
					{t.contacts.title}
				</AppText>
			</View>

			<AppText variant="caption" tone="muted" className="px-1">
				{t.contacts.hint}
			</AppText>

			<Card className="px-4 py-1">
				{HELP_CONTACTS.map((contact) => (
					<ListRow
						key={contact.id}
						icon={contact.id === "emergency" ? "alert-circle-outline" : "call-outline"}
						title={t.contacts[contact.id]}
						subtitle={contact.phone ?? PLACEHOLDER_PHONE}
						trailing={<Icon name="call" size={18} colorClassName="accent-accent" />}
						accessibilityLabel={t.contacts.call(t.contacts[contact.id])}
						onPress={() => dial(contact.phone)}
					/>
				))}
			</Card>
		</Screen>
	);
};

export default ContactsScreen;
