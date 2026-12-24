import { beforeEach, describe, expect, it } from "vitest";

import { BenchUpError } from "../src/benchup/errors.js";
import {
	clearLastError,
	getLastError,
	lastErrorPayload,
	parseLastErrorCommand,
	recordLastError,
} from "../src/last-error.js";

describe("last error", () => {
	beforeEach(() => {
		clearLastError();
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

	it("reports no error when cleared", () => {
		recordLastError("Joint", new Error("failed"));
		clearLastError();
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
