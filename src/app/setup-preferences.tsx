import { type Href, useRouter } from "expo-router";
import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconButton } from "@/components/ui/IconButton";
import { PressableScale } from "@/components/ui/PressableScale";
import { Screen } from "@/components/ui/Screen";
import { Icon } from "@/components/ui/styled";
import { LANGUAGE_OPTIONS, useStrings } from "@/i18n";
import { cn } from "@/lib/cn";
import { getColors, getRoleTheme } from "@/lib/design-tokens";
import { usePreferencesStore } from "@/stores/preferences-store";
import { useSessionStore } from "@/stores/session-store";
import type { Language, ThemePreference } from "@/types/food";

const ThemeSwatch = ({ variant }: { variant: ThemePreference }) => {
	if (variant === "system") {
		return (
			<View className="h-14 w-full flex-row overflow-hidden rounded-[14px] border border-border">
				<View
					className="flex-1 justify-end p-1.5"
					style={{ backgroundColor: getColors("light").screen }}
				>
					<View
						className="h-3 rounded-md"
						style={{ backgroundColor: getColors("light").card }}
					/>
					<View
						className="mt-1 h-1.5 w-2/3 rounded-full"
						style={{ backgroundColor: getRoleTheme("none", "light").accent }}
					/>
				</View>
				<View
					className="flex-1 justify-end p-1.5"
					style={{ backgroundColor: getColors("dark").screen }}
				>
					<View
						className="h-3 rounded-md"
						style={{ backgroundColor: getColors("dark").card }}
					/>
					<View
						className="mt-1 h-1.5 w-2/3 rounded-full"
						style={{ backgroundColor: getRoleTheme("none", "dark").accent }}
					/>
				</View>
			</View>
		);
	}

	const colors = getColors(variant);
	return (
		<View
			className="h-14 w-full justify-end overflow-hidden rounded-[14px] border border-border p-2"
			style={{ backgroundColor: colors.screen }}
		>
			<View className="h-4 rounded-md" style={{ backgroundColor: colors.card }} />
			<View
				className="mt-1.5 h-1.5 w-1/2 rounded-full"
				style={{ backgroundColor: getRoleTheme("none", variant).accent }}
			/>
		</View>
	);
};

/**
 * Post-signup step 2: live interactive selection for app language and light/dark theme.
 */
const SetupPreferencesScreen = () => {
	const router = useRouter();
	const t = useStrings();
	const language = usePreferencesStore((s) => s.language);
	const theme = usePreferencesStore((s) => s.theme);
	const updatePreferences = usePreferencesStore((s) => s.updatePreferences);
	const completeSetup = useSessionStore((s) => s.completeSetup);

	const themeOptions: readonly { value: ThemePreference; label: string }[] = [
		{ value: "system", label: t.theme.system },
		{ value: "light", label: t.theme.light },
		{ value: "dark", label: t.theme.dark },
	];

	const handleLanguage = (next: Language) => updatePreferences({ language: next });
	const handleTheme = (next: ThemePreference) => updatePreferences({ theme: next });

	const handleFinish = () => {
		updatePreferences({ hasOnboarded: true });
		completeSetup();
		router.replace("/" as Href);
	};

	return (
		<Screen role="none">
			<View className="flex-row items-center gap-3 pt-1">
				<IconButton
					icon="chevron-back"
					accessibilityLabel={t.common.goBack}
					variant="card"
					onPress={() => router.back()}
				/>
				<View className="flex-1 gap-1.5">
					<View className="flex-row items-center gap-2">
						<View className="h-1.5 flex-1 rounded-full bg-accent" />
						<View className="h-1.5 flex-1 rounded-full bg-accent" />
					</View>
					<AppText variant="label" tone="muted">
						{t.setup.stepOf(2, 2)}
					</AppText>
				</View>
			</View>

			<View className="gap-1.5 pt-2 pb-1">
				<AppText variant="display">{t.setup.preferencesTitle}</AppText>
				<AppText variant="callout" tone="muted">
					{t.setup.preferencesSubtitle}
				</AppText>
			</View>

			<Card className="gap-3 p-4">
				<AppText variant="headline">{t.language.title}</AppText>
				<View className="flex-row gap-2.5">
					{LANGUAGE_OPTIONS.map((opt) => {
						const selected = opt.value === language;
						return (
							<PressableScale
								key={opt.value}
								accessibilityRole="radio"
								accessibilityLabel={opt.label}
								accessibilityState={{ selected }}
								onPress={() => handleLanguage(opt.value)}
								className={cn(
									"min-h-16 flex-1 flex-row items-center justify-between rounded-[18px] border px-4 py-3 active:opacity-75",
									selected ? "border-accent bg-raised" : "border-border bg-well",
								)}
							>
								<AppText variant="headline" tone={selected ? "accent" : "default"}>
									{opt.label}
								</AppText>
								<View
									className={cn(
										"size-5 items-center justify-center rounded-full border",
										selected
											? "border-accent bg-accent"
											: "border-border-strong bg-transparent",
									)}
								>
									{selected ? (
										<Icon
											name="checkmark"
											size={12}
											colorClassName="accent-accent-foreground"
										/>
									) : null}
								</View>
							</PressableScale>
						);
					})}
				</View>
			</Card>

			<Card className="gap-3 p-4">
				<AppText variant="headline">{t.theme.title}</AppText>
				<View className="flex-row gap-2.5">
					{themeOptions.map((opt) => {
						const selected = opt.value === theme;
						return (
							<PressableScale
								key={opt.value}
								accessibilityRole="radio"
								accessibilityLabel={opt.label}
								accessibilityState={{ selected }}
								onPress={() => handleTheme(opt.value)}
								className={cn(
									"flex-1 items-center gap-2.5 rounded-[18px] border p-2.5 active:opacity-75",
									selected ? "border-accent bg-raised" : "border-border bg-well",
								)}
							>
								<ThemeSwatch variant={opt.value} />
								<View className="flex-row items-center gap-1.5">
									{selected ? <View className="size-2 rounded-full bg-accent" /> : null}
									<AppText
										variant="caption"
										tone={selected ? "accent" : "default"}
										className="font-sans-semibold"
									>
										{opt.label}
									</AppText>
								</View>
							</PressableScale>
						);
					})}
				</View>
			</Card>

			<View className="pt-2">
				<Button
					fullWidth
					tone="primary"
					icon="checkmark"
					label={t.setup.finish}
					onPress={handleFinish}
				/>
			</View>
		</Screen>
	);
};

export default SetupPreferencesScreen;
