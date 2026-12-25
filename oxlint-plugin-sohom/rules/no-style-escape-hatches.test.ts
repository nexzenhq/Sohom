import { describe, expect, test } from "bun:test";

import { countReports } from "../test/harness.ts";

const RULE = "no-style-escape-hatches";

describe(`sohom/${RULE}`, () => {
	test("reports StyleSheet and useCSSVariable imports", () => {
		const source = `import { StyleSheet, View } from "react-native";
import { useCSSVariable } from "uniwind";
`;
		expect(countReports(RULE, source)).toBe(2);
	});

	test("reports raw colors in strings, classes and templates", () => {
		const source = `const a = "#38bdf8";
const b = <View className="bg-[#fff] p-4" />;
const c = \`color: rgba(0, 0, 0, 0.4)\`;
`;
		expect(countReports(RULE, source)).toBe(3);
	});

	test("allows tokens, type imports and lookalikes", () => {
		const source = `import type { StyleSheet } from "react-native";
const a = <View className="bg-card text-muted" />;
const b = "Order #12 is ready";
const c = "#section-header";
`;
		expect(countReports(RULE, source)).toBe(0);
	});
});
