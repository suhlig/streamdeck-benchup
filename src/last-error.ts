import { errorDetails } from "./benchup/errors.js";

export type LastError = {
	context: string;
	message: string;
	hint?: string;
	at: string;
};

export type LastErrorPayload = {
	command: "lastError";
	ok: true;
	error?: LastError;
};

let lastError: LastError | undefined;

export function recordLastError(context: string, error: unknown, at: Date = new Date()): LastError {
	const details = errorDetails(error);
	lastError = {
		context,
		message: details.message,
		...(details.hint ? { hint: details.hint } : {}),
		at: at.toISOString(),
	};
	return lastError;
}

export function getLastError(): LastError | undefined {
	return lastError;
}

export function clearLastError(): void {
	lastError = undefined;
}

export function lastErrorPayload(): LastErrorPayload {
	return lastError === undefined ? { command: "lastError", ok: true } : { command: "lastError", ok: true, error: lastError };
}

export function parseLastErrorCommand(payload: unknown): boolean {
	if (payload === null || typeof payload !== "object") {
		return false;
	}
	return (payload as { command?: unknown }).command === "lastError";
}
