import React from "react";
import { View } from "react-native";

import { AppText } from "@/components/ui/AppText";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

interface ErrorBoundaryState {
	hasError: boolean;
	message: string;
}

/**
 * Contains unexpected render errors and provides a one-tap recovery reset.
 */
export class ErrorBoundary extends React.Component<
	{ children: React.ReactNode },
	ErrorBoundaryState
> {
	state: ErrorBoundaryState = { hasError: false, message: "" };

	static getDerivedStateFromError(error: Error): ErrorBoundaryState {
		return {
			hasError: true,
			message: error.message || "An unexpected error occurred.",
		};
	}

	handleReset = () => {
		this.setState({ hasError: false, message: "" });
	};

	render() {
		if (this.state.hasError) {
			return (
				<View className="flex-1 items-center justify-center bg-screen p-6">
					<Card className="w-full max-w-[380px] gap-3">
						<AppText variant="title">Something went wrong</AppText>
						<AppText variant="callout" tone="muted">
							{this.state.message}
						</AppText>
						<Button
							tone="primary"
							icon="refresh"
							label="Try again"
							onPress={this.handleReset}
						/>
					</Card>
				</View>
			);
		}

		return this.props.children;
	}
}
