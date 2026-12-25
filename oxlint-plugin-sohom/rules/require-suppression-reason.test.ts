import { describe, expect, test } from "bun:test";

import { countReports } from "../test/harness.ts";

const RULE = "require-suppression-reason";

describe(`sohom/${RULE}`, () => {
	test("reports suppressions without a reason", () => {
		const source = `// oxlint-disable-next-line no-debugger
debugger;
// @ts-expect-error
const value: number = "x";
`;
		expect(countReports(RULE, source)).toBe(2);
	});

	test("accepts an inline reason or a comment above", () => {
		const source = `// oxlint-disable-next-line no-debugger -- paused here on purpose
debugger;
// The fixture is deliberately the wrong type.
// @ts-expect-error
const value: number = "x";
`;
		expect(countReports(RULE, source)).toBe(0);
	});
});
