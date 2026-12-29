import { Tabs } from "expo-router/js-tabs";

import { AppTabBar } from "@/components/tab-bar";

const TabsLayout = () => {
	return (
		<Tabs
			screenOptions={{ headerShown: false }}
			tabBar={(props) => <AppTabBar {...props} />}
		>
			<Tabs.Screen name="index" />
			<Tabs.Screen name="explore" />
			<Tabs.Screen name="community" />
		</Tabs>
	);
};

export default TabsLayout;
