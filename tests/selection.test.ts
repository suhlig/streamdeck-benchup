import { describe, expect, it } from "vitest";

import { boundsOf, extractSelectionIds, projectKeyOf, type ObjectBounds } from "../src/benchup/selection.js";

function bounds(size: [number, number, number], min: [number, number, number] = [0, 0, 0]): ObjectBounds {
	return { min, max: [min[0] + size[0], min[1] + size[1], min[2] + size[2]], size };
}

describe("extractSelectionIds", () => {
	it("reads numeric ids and objects from the selection", () => {
		expect(extractSelectionIds({ selection: [12, 14] })).toEqual([12, 14]);
		expect(extractSelectionIds({ selection: [{ id: 12 }, { id: 14 }] })).toEqual([12, 14]);
		expect(extractSelectionIds({ selection: [{ object: { id: 12 } }] })).toEqual([12]);
		expect(extractSelectionIds({ selection: ["12"] })).toEqual([12]);
	});

	it("falls back to objects when selection is empty", () => {
		expect(extractSelectionIds({ selection: [], objects: [{ id: 7 }, { id: 8 }] })).toEqual([7, 8]);
	});

	it("deduplicates ids and ignores unknown shapes", () => {
		expect(extractSelectionIds({ selection: [{ id: 7 }, 7, "x", null] })).toEqual([7]);
		expect(extractSelectionIds({})).toEqual([]);
	});
});

describe("projectKeyOf", () => {
	it("prefers the project file and falls back to the project name", () => {
		expect(projectKeyOf({ project: { file: "/tmp/bench.bup", name: "Bench" } })).toBe("/tmp/bench.bup");
		expect(projectKeyOf({ project: { name: " Bench " } })).toBe("Bench");
		expect(projectKeyOf({})).toBeUndefined();
	});
});

describe("boundsOf", () => {
	it("reads min/max bounds", () => {
		const result = boundsOf({
			id: 1,
			bounds_mm: { min: [0, 9, 500], max: [382, 27, 800] },
		});
		expect(result).toEqual(bounds([382, 18, 300], [0, 9, 500]));
	});

	it("falls back to size_mm", () => {
		expect(boundsOf({ id: 1, size_mm: [10, 20, 30] })).toEqual(bounds([10, 20, 30]));
	});
});
