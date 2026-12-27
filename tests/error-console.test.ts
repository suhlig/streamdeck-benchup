import { afterAll, describe, expect, it } from "vitest";

import { errorConsolePort, errorConsoleUrl } from "../src/error-console.js";
import { clearErrors, recordLastError } from "../src/last-error.js";
import { applyPluginLogLevel } from "../src/log-level.js";

describe("local error console", () => {
	afterAll(() => {
		clearErrors();
		applyPluginLogLevel("info");
	});

	it("serves the console page and recent errors on localhost", async () => {
		clearErrors();
		recordLastError("Joint", new Error("boom"), new Date("2026-12-24T12:00:00Z"));
		const url = await errorConsoleUrl();
		expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/$/);
		expect(errorConsolePort()).toBeTypeOf("number");

		const html = await (await fetch(url)).text();
		expect(html).toContain("BenchUp Stream Deck Plugin — Error Console");
		expect(html).toContain("Stream Deck Plugin Error Console");
		expect(html).toContain("/api/state");

		const state = (await (await fetch(new URL("/api/state", url))).json()) as {
			errors: Array<{ context: string; message: string }>;
			log: { ok: boolean };
			logLevel: string;
		};
		expect(state.errors[0]).toMatchObject({ context: "Joint", message: "boom" });
		expect(state.log.ok).toBe(true);
		expect(state.logLevel).toBe("info");
	});

	it("rejects non-JSON post actions", async () => {
		const url = await errorConsoleUrl();
		const response = await fetch(new URL("/api/open-log", url), { method: "POST" });
		expect(response.status).toBe(403);
		const logLevel = await fetch(new URL("/api/log-level", url), { method: "POST" });
		expect(logLevel.status).toBe(403);
	});

	it("changes and reports the plugin log level", async () => {
		const url = await errorConsoleUrl();
		const update = await fetch(new URL("/api/log-level", url), {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ level: "debug" }),
		});
		const result = (await update.json()) as { ok: boolean; level: string };
		expect(result).toEqual({ ok: true, level: "debug" });

		const state = (await (await fetch(new URL("/api/state", url))).json()) as { logLevel: string };
		expect(state.logLevel).toBe("debug");

		const invalid = await fetch(new URL("/api/log-level", url), {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ level: "trace" }),
		});
		expect(invalid.status).toBe(400);
		expect(((await invalid.json()) as { ok: boolean }).ok).toBe(false);
		expect(((await (await fetch(new URL("/api/state", url))).json()) as { logLevel: string }).logLevel).toBe("debug");
	});
});
