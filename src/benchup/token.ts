import { readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const TOKEN_FILE = "agent-link.token";

/**
 * Candidate locations of BenchUp's local pairing token file.
 *
 * BenchUp stores it in `directories::ProjectDirs::from("", "BenchUp", "BenchUp").data_local_dir()`
 * as `agent-link.token`, so the token can be picked up without pasting it into
 * every tool. An explicit setting or `BENCHUP_AGENT_TOKEN` still takes precedence.
 */
export function benchUpTokenPaths(
	platform: NodeJS.Platform = process.platform,
	env: NodeJS.ProcessEnv = process.env,
	home: string = os.homedir(),
): string[] {
	if (platform === "darwin") {
		return [path.join(home, "Library", "Application Support", "BenchUp.BenchUp", TOKEN_FILE)];
	}
	if (platform === "win32") {
		const localAppData = env.LOCALAPPDATA?.trim() || path.join(home, "AppData", "Local");
		return [
			path.join(localAppData, "BenchUp", "BenchUp", TOKEN_FILE),
			path.join(localAppData, "BenchUp", "BenchUp", "data", TOKEN_FILE),
		];
	}
	const xdgDataHome = env.XDG_DATA_HOME?.trim() || path.join(home, ".local", "share");
	return [path.join(xdgDataHome, "benchup", TOKEN_FILE), path.join(xdgDataHome, "BenchUp", TOKEN_FILE)];
}

/** Reads the first non-empty pairing token found, or `undefined` when none is readable. */
export async function readBenchUpToken(paths: readonly string[] = benchUpTokenPaths()): Promise<string | undefined> {
	for (const candidate of paths) {
		try {
			const value = (await readFile(candidate, "utf8")).trim();
			if (value.length > 0) {
				return value;
			}
		} catch {
			// Try the next platform candidate.
		}
	}
	return undefined;
}
