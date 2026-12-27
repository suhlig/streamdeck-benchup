import streamDeck from "@elgato/streamdeck";

import { describeError } from "./benchup/errors.js";
import { lastErrorPayload, recordLastError, recordLogError } from "./last-error.js";

type PatchableLogger = {
	error: (...data: unknown[]) => unknown;
	__benchupErrorCapture?: boolean;
};

let installed = false;
let suppressCapture = 0;

function formatLogData(data: readonly unknown[]): string {
	return data
		.map((value) => {
			if (typeof value === "string") {
				return value;
			}
			if (value instanceof Error) {
				return value.stack ?? value.message;
			}
			try {
				return JSON.stringify(value);
			} catch {
				return String(value);
			}
		})
		.join(" ")
		.trim();
}

/** Capture every streamDeck.logger.error call, including uncaught failures. */
export function installErrorCapture(): void {
	if (installed) {
		return;
	}
	const logger = streamDeck.logger as unknown as PatchableLogger;
	if (logger.__benchupErrorCapture) {
		installed = true;
		return;
	}
	const original = logger.error.bind(logger);
	logger.error = (...data: unknown[]) => {
		if (suppressCapture === 0) {
			recordLogError(formatLogData(data));
		}
		return original(...data);
	};
	logger.__benchupErrorCapture = true;
	installed = true;
}

/**
 * Record a structured action failure, write the same error to the SDK log,
 * and update an open property inspector. Direct logger.error calls are
 * captured too, so every error-level message reaches the console.
 */
export function reportPluginError(context: string, error: unknown, message?: string): void {
	recordLastError(context, error);
	suppressCapture += 1;
	try {
		streamDeck.logger.error(message ?? `BenchUp ${context.toLowerCase()}: ${describeError(error)}`);
	} finally {
		suppressCapture -= 1;
	}
	void streamDeck.ui.sendToPropertyInspector(lastErrorPayload()).catch(() => undefined);
}
