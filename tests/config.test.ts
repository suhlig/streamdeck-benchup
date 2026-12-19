import { describe, expect, it } from "vitest";

import { resolveConfig } from "../src/benchup/config.js";

describe("resolveConfig", () => {
	it("defaults to live mode", () => {
		expect(resolveConfig({}, {}).mode).toBe("live");
	});

	it("prefers stored settings over environment values", () => {
		const config = resolveConfig(
			{
				mode: "file",
				benchupPath: "/stored/benchup",
				projectPath: "/stored/project.bup",
				agentToken: "stored-token",
				bridgePort: "48000",
			},
			{
				BENCHUP_MODE: "live",
				BENCHUP_BIN: "/env/benchup",
				BENCHUP_PROJECT_PATH: "/env/project.bup",
				BENCHUP_AGENT_TOKEN: "env-token",
				BENCHUP_BRIDGE_PORT: "47000",
			},
		);

		expect(config).toEqual({
			mode: "file",
			binaryPath: "/stored/benchup",
			projectPath: "/stored/project.bup",
			token: "stored-token",
			bridgePort: "48000",
		});
	});

	it("falls back to environment values and trims blank strings", () => {
		const config = resolveConfig(
			{
				mode: "bogus",
				benchupPath: "   ",
				projectPath: "",
				agentToken: " token-value ",
			},
			{
				BENCHUP_MODE: "file",
				BENCHUP_BIN: " /env/benchup ",
				BENCHUP_PROJECT_PATH: " /env/project.bup ",
			},
		);

		expect(config).toEqual({
			mode: "file",
			binaryPath: "/env/benchup",
			projectPath: "/env/project.bup",
			token: "token-value",
			bridgePort: undefined,
		});
	});
});
