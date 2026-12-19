import type { Axis } from "../benchup/selection.js";
import { axisValue, numberValue } from "./settings.js";

export type NudgeSettings = {
	axis?: string;
	deltaMm?: number | string;
};

export function nudgeValues(settings: NudgeSettings = {}): { axis: Axis; delta: number } {
	return {
		axis: axisValue(settings.axis, "z"),
		delta: numberValue(settings.deltaMm) ?? -1,
	};
}

export function nudgeLabel(axis: Axis, delta: number): string {
	const sign = delta > 0 ? "+" : "";
	return `${axis.toUpperCase()} ${sign}${delta}`;
}
