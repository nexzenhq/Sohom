import { useState } from "react";
import { ActivityIndicator, Pressable, View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { Icon } from "@/components/ui/styled";
import { TextField } from "@/components/ui/TextField";
import { useStrings } from "@/i18n";
import { useNoticeStore } from "@/stores/notice-store";
import { useSessionStore } from "@/stores/session-store";

type AuthMode = "signin" | "register";

/** Sign-in / register form. Owns its own form state and calls `login` / `register` from the session store. */
export const AuthCard = () => {
	const t = useStrings();
	const login = useSessionStore((s) => s.login);
	const register = useSessionStore((s) => s.register);
	const showNotice = useNoticeStore((s) => s.showNotice);
	const [authMode, setAuthMode] = useState<AuthMode>("signin");
	const [inputUser, setInputUser] = useState("");
	const [inputPass, setInputPass] = useState("");
	const [confirmPass, setConfirmPass] = useState("");
	const [showPassword, setShowPassword] = useState(false);
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const authTabs = [
		{ value: "signin", label: t.auth.signIn },
		{ value: "register", label: t.auth.createAccount },
	] as const;
	const [isSubmitting, setIsSubmitting] = useState(false);

	const isSignIn = authMode === "signin";

	const handleAuthModeChange = (nextMode: AuthMode) => {
		setAuthMode(nextMode);
		setErrorMsg(null);
		setConfirmPass("");
	};

	// Wraps a setter so typing also clears any visible error.
	const handleFieldChange = (setter: (text: string) => void) => (text: string) => {
		setter(text);
		if (errorMsg) setErrorMsg(null);
	};

	const handleSubmit = async () => {
		if (isSubmitting) return;
		if (!isSignIn && inputPass !== confirmPass) {
			setErrorMsg(t.auth.passwordsMismatch);
			return;
		}

		setIsSubmitting(true);
		try {
			const result = isSignIn
				? await login(inputUser, inputPass)
				: await register(inputUser, inputPass);

			if (!result.ok) {
				setErrorMsg(t.auth.errors[result.error]);
				return;
			}
			setErrorMsg(null);
			setInputPass("");
			setConfirmPass("");
			showNotice("success", isSignIn ? t.auth.welcomeBack : t.auth.accountCreated);
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<Card className="gap-5">
			<SegmentedControl
				options={authTabs}
				value={authMode}
				onChange={handleAuthModeChange}
			/>

			<View className="gap-4">
				<TextField
					label={t.auth.username}
					icon="person-outline"
					value={inputUser}
					onChangeText={handleFieldChange(setInputUser)}
					placeholder={t.auth.usernamePlaceholder}
					autoCapitalize="none"
					autoCorrect={false}
					autoComplete="username"
					textContentType="username"
					returnKeyType="next"
					editable={!isSubmitting}
				/>

				<TextField
					label={t.auth.password}
					icon="lock-closed-outline"
					value={inputPass}
					onChangeText={handleFieldChange(setInputPass)}
					placeholder={
						isSignIn ? t.auth.passwordPlaceholder : t.auth.newPasswordPlaceholder
					}
					secureTextEntry={!showPassword}
					autoComplete={isSignIn ? "current-password" : "new-password"}
					textContentType={isSignIn ? "password" : "newPassword"}
					returnKeyType={isSignIn ? "go" : "next"}
					onSubmitEditing={isSignIn ? handleSubmit : undefined}
					editable={!isSubmitting}
					trailing={
						<Pressable
							accessibilityRole="button"
							accessibilityLabel={
								showPassword ? t.auth.hidePassword : t.auth.showPassword
							}
							onPress={() => setShowPassword((prev) => !prev)}
							className="-mr-3 size-11 items-center justify-center"
						>
							<Icon
								name={showPassword ? "eye-off-outline" : "eye-outline"}
								size={18}
								colorClassName="accent-muted"
							/>
						</Pressable>
					}
				/>

				{!isSignIn ? (
					<TextField
						label={t.auth.confirmPassword}
						icon="checkmark-circle-outline"
						value={confirmPass}
						onChangeText={handleFieldChange(setConfirmPass)}
						placeholder={t.auth.confirmPlaceholder}
						secureTextEntry={!showPassword}
						autoComplete="new-password"
						textContentType="newPassword"
						returnKeyType="go"
						onSubmitEditing={handleSubmit}
						editable={!isSubmitting}
					/>
				) : null}
			</View>

			{errorMsg ? (
				<View
					accessibilityRole="alert"
					className="flex-row items-center gap-2 rounded-2xl bg-danger/15 px-4 py-3"
				>
					<Icon name="alert-circle" size={16} colorClassName="accent-danger" />
					<AppText variant="caption" tone="danger" className="flex-1">
						{errorMsg}
					</AppText>
				</View>
			) : null}

			<Button
				fullWidth
				tone="primary"
				icon={isSignIn ? "arrow-forward" : "person-add-outline"}
				label={isSignIn ? t.auth.signIn : t.auth.createAccount}
				loading={isSubmitting}
				onPress={handleSubmit}
			/>
		</Card>
	);
};

/** Placeholder card shown while the saved session is being restored. */
export const AuthLoadingCard = () => {
	const t = useStrings();
	return (
		<Card className="flex-row items-center gap-3">
			<ActivityIndicator size="small" colorClassName="accent-accent" />
			<AppText variant="callout" tone="muted">
				{t.auth.restoring}
			</AppText>
		</Card>
	);
};
