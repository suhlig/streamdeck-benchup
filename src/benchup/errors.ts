export class BenchUpError extends Error {
	readonly hint?: string;
	readonly applied?: boolean;

	constructor(message: string, options?: { hint?: string; applied?: boolean }) {
		super(message);
		this.name = "BenchUpError";
		this.hint = options?.hint;
		this.applied = options?.applied;
	}
}

export type ErrorDetails = {
	message: string;
	hint?: string;
};

export function errorDetails(error: unknown): ErrorDetails {
	if (error instanceof BenchUpError) {
		return error.hint ? { message: error.message, hint: error.hint } : { message: error.message };
	}
	if (error instanceof Error) {
		return { message: error.message };
	}
	return { message: String(error) };
}

export function describeError(error: unknown): string {
	const details = errorDetails(error);
	return details.hint ? `${details.message} (${details.hint})` : details.message;
}

export function shortError(error: unknown, maxLength = 32): string {
	const message = error instanceof BenchUpError ? error.message : error instanceof Error ? error.message : String(error);
	const firstLine = message.split(/\r?\n/, 1)[0]?.trim() || "Unknown error";
	return firstLine.length > maxLength ? `${firstLine.slice(0, Math.max(1, maxLength - 1))}…` : firstLine;
}
