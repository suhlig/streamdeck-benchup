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

export const MAX_RECENT_ERRORS = 100;

let errors: LastError[] = [];
const listeners = new Set<() => void>();

function notify(): void {
	for (const listener of listeners) {
		try {
			listener();
		} catch {
			// A listener must not break error recording.
		}
	}
}

function append(entry: LastError): LastError {
	errors.push(entry);
	if (errors.length > MAX_RECENT_ERRORS) {
		errors = errors.slice(-MAX_RECENT_ERRORS);
	}
	notify();
	return entry;
}

export function recordLastError(context: string, error: unknown, at: Date = new Date()): LastError {
	const details = errorDetails(error);
	return append({
		context,
		message: details.message,
		...(details.hint ? { hint: details.hint } : {}),
		at: at.toISOString(),
	});
}

export function recordLogError(message: string, at: Date = new Date()): LastError {
	return append({
		context: "Plugin",
		message,
		at: at.toISOString(),
	});
}

export function getLastError(): LastError | undefined {
	return errors[errors.length - 1];
}

export function getErrors(): readonly LastError[] {
	return errors.slice();
}

export function clearErrors(): void {
	errors = [];
	notify();
}

export function clearLastError(): void {
	clearErrors();
}

export function subscribeErrors(listener: () => void): () => void {
	listeners.add(listener);
	return () => {
		listeners.delete(listener);
	};
}

export function lastErrorPayload(): LastErrorPayload {
	return errors.length === 0
		? { command: "lastError", ok: true }
		: { command: "lastError", ok: true, error: errors[errors.length - 1] };
}

export function parseLastErrorCommand(payload: unknown): boolean {
	if (payload === null || typeof payload !== "object") {
		return false;
	}
	return (payload as { command?: unknown }).command === "lastError";
}
