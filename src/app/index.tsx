import { AuthCard, AuthLoadingCard } from "@/components/home/auth-card";
import { Dashboard } from "@/components/home/dashboard";
import { Hero } from "@/components/home/hero";
import { HomeHeader } from "@/components/home/home-header";
import { Screen } from "@/components/ui/Screen";
import { roleKey } from "@/lib/design-tokens";
import { selectAvatarUri, useSessionStore } from "@/stores/session-store";

/** Home screen: the auth form when signed out, the dashboard when signed in. */
const HomeScreen = () => {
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
						lead="Share food,"
						highlight="feed"
						line="your neighbors."
						subtitle="Find free meals nearby or share what you have, live on the map."
					/>
					<AuthCard />
				</>
			)}
		</Screen>
	);
};

export default HomeScreen;
