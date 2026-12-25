/**
 * Captures each screen of the app running in Expo Go, for reviewing UI changes
 * (a small version of t3code's scripts/mobile-showcase.ts).
 *
 * Usage: bun run screenshots [--platform ios|android] [--scene <name>]... [--list]
 *        [--device <udid|serial>] [--port 8081] [--host <ip>] [--settle 2500]
 *
 * Before running: start Metro (`bun run start`), open the app once on the simulator or
 * emulator, and sign in (the session persists, so signed-in screens render).
 * Images land in .shots/mobile/<platform>/<scene>.png (gitignored).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { join } from "node:path";
import { parseArgs } from "node:util";

/** Each scene is an Expo Router path, opened as a deep link. */
const SCENES = {
	home: "/",
	profile: "/profile",
	"map-looking": "/explore?mode=looking",
	"map-serving": "/explore?mode=serving",
} as const;

type Scene = keyof typeof SCENES;
type Platform = "ios" | "android";

const isScene = (value: string): value is Scene => value in SCENES;

const { values } = parseArgs({
	args: Bun.argv.slice(2),
	options: {
		platform: { type: "string", default: "ios" },
		scene: { type: "string", multiple: true },
		device: { type: "string" },
		port: { type: "string", default: "8081" },
		host: { type: "string" },
		settle: { type: "string", default: "2500" },
		list: { type: "boolean", default: false },
	},
});

if (values.list) {
	for (const [name, path] of Object.entries(SCENES))
		console.log(`${name.padEnd(14)} ${path}`);
	process.exit(0);
}

const platform = values.platform;
if (platform !== "ios" && platform !== "android") {
	console.error(`Unsupported --platform '${platform}'. Use ios or android.`);
	process.exit(1);
}

const requested = values.scene ?? Object.keys(SCENES);
const unknown = requested.filter((name) => !isScene(name));
if (unknown.length > 0) {
	console.error(`Unknown scene: ${unknown.join(", ")}. Run with --list to see them.`);
	process.exit(1);
}
const scenes = requested.filter(isScene);

/** First non-internal IPv4, so an emulator (or a device) can reach Metro on this machine. */
const lanIpv4 = (): string => {
	const address = Object.values(networkInterfaces())
		.flatMap((entries) => entries ?? [])
		.find((entry) => entry.family === "IPv4" && !entry.internal);
	if (!address) throw new Error("No LAN IPv4 address found; pass --host.");
	return address.address;
};

// The iOS Simulator shares the Mac's network; an Android emulator needs the LAN address.
const host = values.host ?? (platform === "ios" ? "127.0.0.1" : lanIpv4());
const settleMs = Number(values.settle);
const outDir = join(process.cwd(), ".shots", "mobile", platform);
mkdirSync(outDir, { recursive: true });

/** Runs a command and returns stdout, exiting with its stderr on failure. */
const run = (cmd: string[]): Uint8Array => {
	const proc = Bun.spawnSync(cmd, { stdout: "pipe", stderr: "pipe" });
	if (proc.exitCode !== 0) {
		console.error(`\`${cmd.join(" ")}\` failed:\n${proc.stderr.toString()}`);
		process.exit(1);
	}
	return proc.stdout;
};

const DRIVERS: Record<
	Platform,
	{ open: (url: string) => void; capture: (file: string) => void }
> = {
	ios: {
		open: (url) => run(["xcrun", "simctl", "openurl", values.device ?? "booted", url]),
		capture: (file) =>
			run(["xcrun", "simctl", "io", values.device ?? "booted", "screenshot", file]),
	},
	android: {
		open: (url) =>
			run([
				"adb",
				...(values.device ? ["-s", values.device] : []),
				"shell",
				"am",
				"start",
				"-a",
				"android.intent.action.VIEW",
				"-d",
				url,
			]),
		capture: (file) =>
			writeFileSync(
				file,
				run([
					"adb",
					...(values.device ? ["-s", values.device] : []),
					"exec-out",
					"screencap",
					"-p",
				]),
			),
	},
};

const driver = DRIVERS[platform];
for (const scene of scenes) {
	// Expo Go deep links put the router path after `/--`.
	const url = `exp://${host}:${values.port}/--${SCENES[scene]}`;
	driver.open(url);
	await Bun.sleep(settleMs);
	const file = join(outDir, `${scene}.png`);
	driver.capture(file);
	console.log(`✓ ${scene.padEnd(14)} ${file}`);
}
