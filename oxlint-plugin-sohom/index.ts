import { definePlugin } from "@oxlint/plugins";

import noStyleEscapeHatches from "./rules/no-style-escape-hatches.ts";
import noUnreasonedStateSync from "./rules/no-unreasoned-state-sync.ts";
import requireSuppressionReason from "./rules/require-suppression-reason.ts";

/** Project lint rules, loaded through `jsPlugins` in .oxlintrc.json. Modeled on t3code's plugin. */
export default definePlugin({
	meta: { name: "sohom" },
	rules: {
		"no-style-escape-hatches": noStyleEscapeHatches,
		"no-unreasoned-state-sync": noUnreasonedStateSync,
		"require-suppression-reason": requireSuppressionReason,
	},
});
