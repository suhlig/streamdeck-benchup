import { describeError } from "../benchup/errors.js";
import { reportPluginError } from "../plugin-errors.js";

type AlertAction = {
	showAlert(): Promise<void>;
	setTitle?(title?: string): Promise<void>;
};

export async function failAction(action: AlertAction, title: string | undefined, error: unknown): Promise<void> {
	reportPluginError(title ?? "BenchUp", error, `BenchUp: ${describeError(error)}`);
	await action.showAlert().catch(() => undefined);
	if (title !== undefined) {
		await action.setTitle?.(title).catch(() => undefined);
	}
}

export function truncate(value: string, maxLength: number): string {
	const normalized = value.replace(/\s+/g, " ").trim();
	if (normalized.length <= maxLength) {
		return normalized;
	}
	return `${normalized.slice(0, Math.max(1, maxLength - 1))}…`;
}
