import { describe, expect, test } from "bun:test";

import { countReports } from "../test/harness.ts";

const RULE = "no-unreasoned-state-sync";

describe(`sohom/${RULE}`, () => {
	test("reports every effect hook, including member calls", () => {
		const source = `import React, { useEffect } from "react";
export function Panel() {
	useEffect(() => {}, []);
	React.useLayoutEffect(() => {});
	return null;
}
`;
		expect(countReports(RULE, source)).toBe(2);
	});

	test("ignores comments, strings and lookalike names", () => {
		const source = `// useEffect(() => {})
const label = "useEffect(() => {})";
const alias = useEffect;
`;
		expect(countReports(RULE, source)).toBe(0);
	});

	test("skips test files", () => {
		expect(countReports(RULE, "useEffect(() => {});\n", "src/Panel.test.tsx")).toBe(0);
	});
});
