import { AXES, type Axis } from "../benchup/selection.js";

export function nextAxis(axis: Axis): Axis {
	return AXES[(AXES.indexOf(axis) + 1) % AXES.length]!;
}
