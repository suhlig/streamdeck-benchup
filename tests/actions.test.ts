import { describe, expect, it } from "vitest";

import { classifyPress, LONG_PRESS_MS } from "../src/actions/base.js";
import { copyLabel, copyOffset } from "../src/actions/copy-offset.js";
import { distributeBounds } from "../src/actions/distribute-bounds.js";
import { nudgeLabel, nudgeValues } from "../src/actions/nudge-preset.js";
import type { SceneObject } from "../src/benchup/types.js";

function board(id: number, name: string, min: [number, number, number], size: [number, number, number]): SceneObject {
	return {
		id,
		name,
		kind: "group",
		bounds_mm: {
			min,
			max: [min[0] + size[0], min[1] + size[1], min[2] + size[2]],
		},
		size_mm: size,
	};
}

describe("classifyPress", () => {
	it("separates short presses from long presses", () => {
		expect(classifyPress(0)).toBe("short");
		expect(classifyPress(LONG_PRESS_MS - 1)).toBe("short");
		expect(classifyPress(LONG_PRESS_MS)).toBe("long");
		expect(classifyPress(LONG_PRESS_MS + 100)).toBe("long");
	});
});

describe("copy label and offset", () => {
	it("defaults to 100 mm along Z", () => {
		expect(copyOffset({})).toEqual([0, 0, 100]);
		expect(copyLabel([0, 0, 100])).toEqual({ main: "+100 Z", sub: "mm" });
	});

	it("treats missing components as zero once an offset is set", () => {
		expect(copyOffset({ offsetX: "200" })).toEqual([200, 0, 0]);
		expect(copyLabel([0, 0, 0])).toEqual({ main: "+0", sub: "mm" });
	});

	it("formats multi-axis offsets compactly", () => {
		expect(copyLabel([10, 0, 50])).toEqual({ main: "10/0/50", sub: "mm x/y/z" });
	});
});

describe("nudge values", () => {
	it("uses the configured axis and signed distance", () => {
		expect(nudgeValues({ axis: "y", deltaMm: "-2.5" })).toEqual({ axis: "y", delta: -2.5 });
		expect(nudgeLabel("z", 1)).toBe("Z +1");
		expect(nudgeLabel("x", -1)).toBe("X -1");
	});
});

describe("distributeBounds", () => {
	const bottom = board(1, "Bottom", [0, 0, 0], [382, 18, 18]);
	const top = board(2, "Top", [0, 0, 1782], [382, 18, 18]);
	const shelf1 = board(3, "Shelf1", [0, 9, 500], [382, 18, 300]);
	const shelf2 = board(4, "Shelf2", [0, 9, 1000], [382, 18, 300]);
	const side = board(5, "Side", [0, 0, 0], [400, 18, 1800]);
	const back = board(6, "Back", [0, 372, 0], [382, 6, 1800]);

	it("finds the inner faces of the bottom and top", () => {
		expect(distributeBounds([shelf1, shelf2], [bottom, top, shelf1, shelf2, side, back], "z")).toEqual({ from: 18, to: 1782 });
	});

	it("returns undefined without enclosing boards", () => {
		expect(distributeBounds([shelf1, shelf2], [shelf1, shelf2, side], "z")).toBeUndefined();
	});
});
