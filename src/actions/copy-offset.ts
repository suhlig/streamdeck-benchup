import { AXES } from "../benchup/selection.js";
import type { Vec3 } from "../benchup/types.js";
import { numberValue, stringValue } from "./settings.js";

export type CopySettings = {
	offsetX?: number | string;
	offsetY?: number | string;
	offsetZ?: number | string;
};

export function copyOffset(settings: CopySettings = {}): Vec3 {
	const keys = ["offsetX", "offsetY", "offsetZ"] as const;
	const hasAny = keys.some((key) => stringValue(settings[key]) !== undefined);
	if (!hasAny) {
		return [0, 0, 100];
	}
	return [numberValue(settings.offsetX) ?? 0, numberValue(settings.offsetY) ?? 0, numberValue(settings.offsetZ) ?? 0];
}

export function copyLabel(offset: Vec3): { main: string; sub: string } {
	const parts = offset
		.map((value, index) => ({ value, axis: AXES[index]! }))
		.filter((entry) => entry.value !== 0);
	if (parts.length === 1) {
		const part = parts[0]!;
		const sign = part.value > 0 ? "+" : "";
		return { main: `${sign}${part.value} ${part.axis.toUpperCase()}`, sub: "mm" };
	}
	if (parts.length === 0) {
		return { main: "+0", sub: "mm" };
	}
	return { main: `${offset[0]}/${offset[1]}/${offset[2]}`, sub: "mm x/y/z" };
}
