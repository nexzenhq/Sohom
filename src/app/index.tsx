import { AuthCard, AuthLoadingCard } from "@/components/home/auth-card";
import { Dashboard } from "@/components/home/dashboard";
import { Hero } from "@/components/home/hero";
import { HomeHeader } from "@/components/home/home-header";
import { Screen } from "@/components/ui/Screen";
import { useStrings } from "@/i18n";
import { roleKey } from "@/lib/design-tokens";
import { selectAvatarUri, useSessionStore } from "@/stores/session-store";

/** Home screen: the auth form when signed out, the dashboard when signed in. */
const HomeScreen = () => {
	const t = useStrings();
	const hasHydrated = useSessionStore((s) => s.hasHydrated);
	const isAuthenticated = useSessionStore((s) => s.session !== null);
	const avatarUri = useSessionStore(selectAvatarUri);
	const role = useSessionStore((s) => s.role);

	return (
		<Screen role={isAuthenticated ? roleKey(role) : "none"}>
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
