import { isAxis, type Axis } from "../benchup/selection.js";

export function numberValue(value: unknown): number | undefined {
	if (typeof value === "number" && Number.isFinite(value)) {
		return value;
	}
	if (typeof value === "string" && value.trim().length > 0) {
		const parsed = Number(value.trim());
		if (Number.isFinite(parsed)) {
			return parsed;
		}
	}
	return undefined;
}

export function stringValue(value: unknown): string | undefined {
	if (typeof value === "string") {
		const trimmed = value.trim();
		return trimmed.length > 0 ? trimmed : undefined;
	}
	return undefined;
}

export function booleanValue(value: unknown): boolean {
	return value === true || value === "true" || value === "on" || value === 1 || value === "1";
}

export function axisValue(value: unknown, fallback: Axis): Axis {
	return isAxis(value) ? value : fallback;
}

export function choiceValue<T extends string>(value: unknown, choices: readonly T[], fallback: T): T {
	return typeof value === "string" && (choices as readonly string[]).includes(value) ? (value as T) : fallback;
}
