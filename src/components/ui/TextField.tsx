import type { ReactNode } from "react";
import { TextInput, type TextInputProps, View } from "react-native";

import { AppText } from "./AppText";
import { Icon, type IconName } from "./styled";

export type TextFieldProps = Omit<TextInputProps, "placeholderTextColor"> & {
	label: string;
	icon?: IconName;
	/** Right-side control, e.g. a show-password toggle. */
	trailing?: ReactNode;
};

/** Labeled input in a big rounded box, like the prompt field in the reference. */
export function TextField({ label, icon, trailing, ...inputProps }: TextFieldProps) {
	return (
		<View className="gap-2">
			<AppText variant="label" tone="muted" className="px-1">
				{label}
			</AppText>
			<View className="min-h-14 flex-row items-center gap-3 rounded-3xl border border-border bg-well px-4">
				{icon ? <Icon name={icon} size={18} colorClassName="accent-subtle" /> : null}
				<TextInput
					className="flex-1 py-3.5 font-sans text-[15px] text-foreground"
					placeholderTextColorClassName="accent-subtle"
					selectionColorClassName="accent-accent"
					cursorColorClassName="accent-accent"
					{...inputProps}
				/>
				{trailing}
			</View>
		</View>
	);
}
