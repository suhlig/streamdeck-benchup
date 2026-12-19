import { AXES, boundsOf, rangeAlong, type Axis } from "../benchup/selection.js";
import type { SceneObject } from "../benchup/types.js";

/**
 * Find the inner distance between the nearest unselected boards below and above the
 * selection along the given axis (typically the inner faces of the bottom and top).
 */
export function distributeBounds(
	selected: readonly SceneObject[],
	all: readonly SceneObject[],
	axis: Axis,
): { from: number; to: number } | undefined {
	const selectedBounds = selected
		.map((object) => ({ id: object.id, bounds: boundsOf(object) }))
		.filter((entry): entry is { id: number; bounds: NonNullable<ReturnType<typeof boundsOf>> } => entry.bounds !== undefined);
	if (selectedBounds.length === 0) {
		return undefined;
	}
	const selectedIds = new Set(selected.map((object) => object.id));
	const crossAxes = AXES.filter((entry) => entry !== axis);

	let selectionMin = Number.POSITIVE_INFINITY;
	let selectionMax = Number.NEGATIVE_INFINITY;
	for (const entry of selectedBounds) {
		const range = rangeAlong(entry.bounds, axis);
		selectionMin = Math.min(selectionMin, range.min);
		selectionMax = Math.max(selectionMax, range.max);
	}

	const crossRanges = crossAxes.map((crossAxis) => {
		let min = Number.POSITIVE_INFINITY;
		let max = Number.NEGATIVE_INFINITY;
		for (const entry of selectedBounds) {
			const range = rangeAlong(entry.bounds, crossAxis);
			min = Math.min(min, range.min);
			max = Math.max(max, range.max);
		}
		return { axis: crossAxis, min, max };
	});

	let from: number | undefined;
	let to: number | undefined;

	for (const candidate of all) {
		if (selectedIds.has(candidate.id)) {
			continue;
		}
		const bounds = boundsOf(candidate);
		if (!bounds) {
			continue;
		}
		const overlaps = crossRanges.every((range) => {
			const candidateRange = rangeAlong(bounds, range.axis);
			return Math.min(candidateRange.max, range.max) - Math.max(candidateRange.min, range.min) > 0.5;
		});
		if (!overlaps) {
			continue;
		}
		const range = rangeAlong(bounds, axis);
		if (range.max <= selectionMin + 0.5) {
			from = from === undefined ? range.max : Math.max(from, range.max);
		}
		if (range.min >= selectionMax - 0.5) {
			to = to === undefined ? range.min : Math.min(to, range.min);
		}
	}

	if (from === undefined || to === undefined || to <= from) {
		return undefined;
	}
	return { from, to };
}
