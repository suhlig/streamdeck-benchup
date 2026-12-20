import { AXES, type Axis } from "../benchup/selection.js";
import { axisValue } from "./settings.js";

export function nextAxis(axis: Axis): Axis {
	return AXES[(AXES.indexOf(axis) + 1) % AXES.length]!;
}

export function selectionKey(ids: number[]): number[] {
	return [...new Set(ids)].sort((left, right) => left - right);
}

export function isSameSelection(previous: number[] | undefined, current: number[]): boolean {
	if (!previous || previous.length !== current.length) {
		return false;
	}
	return previous.every((id, index) => id === current[index]);
}

export type GrainMemory = {
	project?: string;
	axis?: string;
};

export type GrainChoice = {
	project: string;
	lastSelection?: number[];
	selection: number[];
};

/**
 * Resolves the axis for a Grain press. A new project starts at X, a new selection
 * gets the remembered axis, and a repeated press on the same selection advances it.
 */
export function chooseGrainAxis(memory: GrainMemory, choice: GrainChoice): Axis {
	const sameProject = memory.project !== undefined && memory.project === choice.project;
	const remembered = sameProject ? axisValue(memory.axis, "x") : "x";
	const sameSelection = sameProject && isSameSelection(choice.lastSelection, selectionKey(choice.selection));
	return sameSelection ? nextAxis(remembered) : remembered;
}
