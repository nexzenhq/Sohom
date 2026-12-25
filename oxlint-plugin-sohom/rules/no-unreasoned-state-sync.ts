import { defineRule, type ESTree } from "@oxlint/plugins";

const EFFECT_HOOKS = new Set(["useEffect", "useLayoutEffect", "useInsertionEffect"]);
const EFFECT_HOOK_TEXT = /use(?:Layout|Insertion)?Effect/;
const TEST_FILE = /\.(?:test|spec)\.[cm]?[jt]sx?$/;

const isEffectHookCall = ({ callee }: ESTree.CallExpression): boolean => {
	if (callee.type === "Identifier") return EFFECT_HOOKS.has(callee.name);
	return (
		callee.type === "MemberExpression" &&
		!callee.computed &&
		callee.property.type === "Identifier" &&
		EFFECT_HOOKS.has(callee.property.name)
	);
};

// Agents read this message and act on it, so it walks the alternatives before it shows the way out.
const MESSAGE =
	"Stop and reconsider before keeping this effect. " +
	"Is it computable from props or state? Compute it during render; the React Compiler memoizes it. " +
	"Does it respond to a user action? Do it in that handler. " +
	"Does it reset state when a prop changes? Key the component on that prop. " +
	"Does it load app data? Use a TanStack Query hook. " +
	"Does it read shared client state? Use a Zustand store. " +
	"An effect is right only when it keeps something outside React in step while mounted: " +
	"a listener, timer, native module, WebView, subscription or resource held until unmount. " +
	"If so, name it on the line above: " +
	"`// oxlint-disable-next-line sohom/no-unreasoned-state-sync -- <what it syncs with and why>`.";

/** Reports every React effect hook; one that stays says why in its suppression. */
export default defineRule({
	meta: {
		type: "suggestion",
		docs: {
			description:
				"Report every React effect hook, the usual way state gets synchronized; one that stays says why.",
		},
	},
	create(context) {
		if (
			TEST_FILE.test(context.filename) ||
			!EFFECT_HOOK_TEXT.test(context.sourceCode.text)
		) {
			return {};
		}
		return {
			CallExpression(node) {
				if (isEffectHookCall(node)) context.report({ node, message: MESSAGE });
			},
		};
	},
});
