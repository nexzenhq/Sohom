import { defineRule } from "@oxlint/plugins";

// A whole-token hex color (#fff, #ffffff, #ffffff80) or a CSS color function.
const RAW_COLOR =
	/(?<![\w&#])#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})(?![\w-])|\b(?:rgba?|hsla?)\(/iu;

const COLOR_MESSAGE =
	"Use a theme token (bg-card, text-muted, accent-accent...) instead of a raw color. " +
	"New colors go in src/global.css (@theme); JS-only copies go in src/lib/design-tokens.ts.";

/**
 * Keeps styling on Uniwind classes and theme tokens: no StyleSheet, no raw colors,
 * no useCSSVariable (it adds a theme subscription where a className would do).
 * Token files are exempted in .oxlintrc.json.
 */
export default defineRule({
	meta: {
		type: "problem",
		docs: { description: "Keep styling on Uniwind classes and theme tokens." },
	},
	create(context) {
		return {
			ImportDeclaration(node) {
				if (node.importKind === "type") return;
				const source = node.source.value;
				for (const specifier of node.specifiers) {
					if (specifier.type !== "ImportSpecifier" || specifier.importKind === "type")
						continue;
					const imported =
						specifier.imported.type === "Identifier"
							? specifier.imported.name
							: specifier.imported.value;
					if (source === "react-native" && imported === "StyleSheet") {
						context.report({
							node: specifier,
							message: "Style with className (Uniwind) instead of StyleSheet.",
						});
					}
					if (source === "uniwind" && imported === "useCSSVariable") {
						context.report({
							node: specifier,
							message:
								"Use a semantic className instead of useCSSVariable; for JS-only values read src/lib/design-tokens.ts.",
						});
					}
				}
			},
			Literal(node) {
				if (typeof node.value === "string" && RAW_COLOR.test(node.value)) {
					context.report({ node, message: COLOR_MESSAGE });
				}
			},
			TemplateElement(node) {
				if (RAW_COLOR.test(node.value.cooked ?? "")) {
					context.report({ node, message: COLOR_MESSAGE });
				}
			},
		};
	},
});
