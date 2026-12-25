import { AuthCard, AuthLoadingCard } from "@/components/home/auth-card";
import { Dashboard } from "@/components/home/dashboard";
import { Hero } from "@/components/home/hero";
import { HomeHeader } from "@/components/home/home-header";
import { Screen } from "@/components/ui/Screen";
import { useAppState } from "@/context/app-context";
import { roleKey } from "@/lib/design-tokens";

/** Home screen: the auth form when signed out, the dashboard when signed in. */
export default function HomeScreen() {
	const { isHydrating, isAuthenticated, avatarUri, role } = useAppState();

	return (
		<Screen role={isAuthenticated ? roleKey(role) : "none"}>
			<HomeHeader isAuthenticated={isAuthenticated} avatarUri={avatarUri} />

			{isHydrating ? (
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
}
