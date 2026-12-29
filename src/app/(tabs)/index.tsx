import { type Href, Redirect } from "expo-router";
import { useState } from "react";

import { AuthCard, AuthLoadingCard } from "@/components/home/auth-card";
import { Dashboard } from "@/components/home/dashboard";
import { Hero } from "@/components/home/hero";
import { HomeHeader } from "@/components/home/home-header";
import { Screen } from "@/components/ui/Screen";
import { useStrings } from "@/i18n";
import { roleKey } from "@/lib/design-tokens";
import { queryClient } from "@/lib/query-client";
import { usePreferencesStore } from "@/stores/preferences-store";
import { selectAvatarUri, useSessionStore } from "@/stores/session-store";

/** Home screen: the auth form when signed out, the dashboard when signed in. */
const HomeScreen = () => {
	const t = useStrings();
	const hasHydrated = useSessionStore((s) => s.hasHydrated);
	const isAuthenticated = useSessionStore((s) => s.session !== null);
	const avatarUri = useSessionStore(selectAvatarUri);
	const role = useSessionStore((s) => s.role);
	const needsSetup = useSessionStore((s) => s.needsSetup);
	const prefsHydrated = usePreferencesStore((s) => s.hasHydrated);
	const hasOnboarded = usePreferencesStore((s) => s.hasOnboarded);
	const [refreshing, setRefreshing] = useState(false);

	if (prefsHydrated && !hasOnboarded) return <Redirect href={"/welcome" as Href} />;
	if (hasHydrated && isAuthenticated && needsSetup) {
		return <Redirect href={"/setup-permissions" as Href} />;
	}

	const handleRefresh = async () => {
		setRefreshing(true);
		await queryClient.invalidateQueries();
		setRefreshing(false);
	};

	return (
		<Screen
			inTab
			role={isAuthenticated ? roleKey(role) : "none"}
			refreshing={refreshing}
			onRefresh={isAuthenticated ? handleRefresh : undefined}
		>
			<HomeHeader isAuthenticated={isAuthenticated} avatarUri={avatarUri} />

			{!hasHydrated ? (
				<AuthLoadingCard />
			) : isAuthenticated ? (
				<Dashboard />
			) : (
				<>
					<Hero
						lead={t.welcome.lead}
						highlight={t.welcome.highlight}
						line={t.welcome.line}
						subtitle={t.welcome.subtitle}
					/>
					<AuthCard />
				</>
			)}
		</Screen>
	);
};

export default HomeScreen;
