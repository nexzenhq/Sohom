import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const PLUGIN_PATH = resolve(import.meta.dir, "../index.ts");
const OXLINT = resolve(
	import.meta.dir,
	process.platform === "win32"
		? "../../node_modules/.bin/oxlint.exe"
		: "../../node_modules/.bin/oxlint",
);

/**
 * Lints `source` as `filename` with only `sohom/<rule>` enabled and returns how many
 * times that rule reported. Runs the real oxlint CLI so the plugin loads as it does in CI.
 */
export const countReports = (
	rule: string,
	source: string,
	filename = "src/Component.tsx",
) => {
	const dir = mkdtempSync(join(tmpdir(), "oxlint-sohom-"));
	try {
		const file = join(dir, filename);
		const configPath = join(dir, ".oxlintrc.json");
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, source);
		writeFileSync(
			configPath,
			JSON.stringify({ jsPlugins: [PLUGIN_PATH], rules: { [`sohom/${rule}`]: "error" } }),
		);
		const proc = Bun.spawnSync([OXLINT, "-c", configPath, file], { cwd: dir });
		const output = proc.stdout.toString() + proc.stderr.toString();
		return output.match(new RegExp(`sohom\\(${rule}\\)`, "g"))?.length ?? 0;
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
};
