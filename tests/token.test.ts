import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { benchUpTokenPaths, readBenchUpToken } from "../src/benchup/token.js";

describe("benchUpTokenPaths", () => {
	it("uses the macOS application support directory", () => {
		expect(benchUpTokenPaths("darwin", {}, "/Users/me")).toEqual([
			"/Users/me/Library/Application Support/BenchUp.BenchUp/agent-link.token",
		]);
	});

	it("uses XDG_DATA_HOME on Linux and falls back to ~/.local/share", () => {
		expect(benchUpTokenPaths("linux", { XDG_DATA_HOME: "/data" }, "/home/me")).toEqual([
			"/data/benchup/agent-link.token",
			"/data/BenchUp/agent-link.token",
		]);
		expect(benchUpTokenPaths("linux", {}, "/home/me")).toEqual([
			"/home/me/.local/share/benchup/agent-link.token",
			"/home/me/.local/share/BenchUp/agent-link.token",
		]);
	});
});

describe("readBenchUpToken", () => {
	it("returns the first non-empty trimmed token", async () => {
		const dir = await mkdtemp(path.join(os.tmpdir(), "benchup-token-"));
		const first = path.join(dir, "missing.token");
		const second = path.join(dir, "agent-link.token");
		await writeFile(second, "  paired-token  \n");

		await expect(readBenchUpToken([first, second])).resolves.toBe("paired-token");
	});

	it("returns undefined when no token file is readable", async () => {
		await expect(readBenchUpToken([path.join(os.tmpdir(), "does-not-exist-benchup.token")])).resolves.toBeUndefined();
	});
});
