import { beforeEach, describe, expect, it } from "vitest";

import { BenchUpError } from "../src/benchup/errors.js";
import {
	clearErrors,
	getErrors,
	getLastError,
	lastErrorPayload,
	MAX_RECENT_ERRORS,
	parseLastErrorCommand,
	recordLastError,
	recordLogError,
	subscribeErrors,
} from "../src/last-error.js";

describe("last error and history", () => {
	beforeEach(() => {
		clearErrors();
	});

	it("records the message, hint, context, and timestamp", () => {
		const at = new Date("2026-12-24T12:00:00Z");
		recordLastError("Joint", new BenchUpError("Select exactly two boards.", { hint: "Select two boards." }), at);
		expect(getLastError()).toEqual({
			context: "Joint",
			message: "Select exactly two boards.",
			hint: "Select two boards.",
			at: "2026-12-24T12:00:00.000Z",
		});
		expect(lastErrorPayload()).toEqual({
			command: "lastError",
			ok: true,
			error: {
				context: "Joint",
				message: "Select exactly two boards.",
				hint: "Select two boards.",
				at: "2026-12-24T12:00:00.000Z",
			},
		});
	});

	it("handles plain errors and strings", () => {
		const at = new Date("2026-12-24T12:00:00Z");
		recordLastError("View", new Error("View framing needs Live mode."), at);
		expect(getLastError()).toEqual({
			context: "View",
			message: "View framing needs Live mode.",
			at: "2026-12-24T12:00:00.000Z",
		});
		recordLastError("Nudge", "Something went wrong", at);
		expect(getLastError()?.message).toBe("Something went wrong");
	});

	it("keeps recent errors in order and records raw logger errors", () => {
		const at = new Date("2026-12-24T12:00:00Z");
		recordLastError("Joint", new Error("first"), at);
		recordLogError("BenchUp: unexpected failure", at);
		expect(getErrors().map((error) => [error.context, error.message])).toEqual([
			["Joint", "first"],
			["Plugin", "BenchUp: unexpected failure"],
		]);
	});

	it("caps history at the recent error limit", () => {
		for (let index = 0; index < MAX_RECENT_ERRORS + 5; index += 1) {
			recordLastError("Joint", new Error(`failure ${index}`));
		}
		expect(getErrors()).toHaveLength(MAX_RECENT_ERRORS);
		expect(getErrors()[0]?.message).toBe("failure 5");
		expect(getLastError()?.message).toBe(`failure ${MAX_RECENT_ERRORS + 4}`);
	});

	it("notifies subscribers when errors are added or cleared", () => {
		let calls = 0;
		const unsubscribe = subscribeErrors(() => {
			calls += 1;
		});
		recordLastError("Joint", new Error("first"));
		clearErrors();
		expect(calls).toBe(2);
		unsubscribe();
		recordLastError("Joint", new Error("second"));
		expect(calls).toBe(2);
	});

	it("reports no error after clearing", () => {
		recordLastError("Joint", new Error("failed"));
		clearErrors();
		expect(getLastError()).toBeUndefined();
		expect(lastErrorPayload()).toEqual({ command: "lastError", ok: true });
	});

	it("recognizes last-error commands", () => {
		expect(parseLastErrorCommand({ command: "lastError" })).toBe(true);
		expect(parseLastErrorCommand({ command: "logTail" })).toBe(false);
		expect(parseLastErrorCommand(null)).toBe(false);
		expect(parseLastErrorCommand("lastError")).toBe(false);
	});
});
