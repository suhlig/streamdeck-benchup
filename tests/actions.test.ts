import type { KeyDownEvent, KeyUpEvent, WillDisappearEvent } from "@elgato/streamdeck";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BenchUpKeyAction, LONG_PRESS_MS } from "../src/actions/base.js";
import { copyLabel, copyOffset } from "../src/actions/copy-offset.js";
import { distributeBounds } from "../src/actions/distribute-bounds.js";
import { chooseGrainAxis, nextAxis, selectionKey } from "../src/actions/grain-axis.js";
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

class ImmediateAction extends BenchUpKeyAction {
	shortPresses = 0;

	constructor(openDocs?: (anchor: string) => Promise<void>) {
		super("test", openDocs);
	}

	protected async onShortPress(): Promise<void> {
		this.shortPresses += 1;
	}
}

function event(action: BenchUpKeyAction, id: string, type: "down" | "up" | "disappear") {
	return { action: Object.assign(Object.create(Object.getPrototypeOf(action)), { id }), payload: { settings: {} }, type } as unknown as
		| KeyDownEvent
		| KeyUpEvent
		| WillDisappearEvent;
}

describe("key press gestures", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("runs a short press immediately on release before the long-press threshold", async () => {
		vi.useFakeTimers();
		const docs: string[] = [];
		const action = new ImmediateAction(async (anchor) => {
			docs.push(anchor);
		});
		action.onKeyDown(event(action, "key-1", "down"));
		vi.advanceTimersByTime(LONG_PRESS_MS - 1);
		await action.onKeyUp(event(action, "key-1", "up"));
		expect(action.shortPresses).toBe(1);
		await vi.advanceTimersByTimeAsync(1);
		expect(docs).toEqual([]);
	});

	it("opens documentation as soon as the long-press threshold is reached without waiting for release", async () => {
		vi.useFakeTimers();
		const docs: string[] = [];
		const action = new ImmediateAction(async (anchor) => {
			docs.push(anchor);
		});
		action.onKeyDown(event(action, "key-2", "down"));
		await vi.advanceTimersByTimeAsync(LONG_PRESS_MS - 1);
		expect(docs).toEqual([]);
		await vi.advanceTimersByTimeAsync(1);
		expect(docs).toEqual(["test"]);
		await action.onKeyUp(event(action, "key-2", "up"));
		expect(action.shortPresses).toBe(0);
		expect(docs).toEqual(["test"]);
	});

	it("cancels a pending long press when the key disappears", async () => {
		vi.useFakeTimers();
		const docs: string[] = [];
		const action = new ImmediateAction(async (anchor) => {
			docs.push(anchor);
		});
		action.onKeyDown(event(action, "key-3", "down"));
		action.onWillDisappear(event(action, "key-3", "disappear") as WillDisappearEvent);
		await vi.advanceTimersByTimeAsync(LONG_PRESS_MS);
		expect(docs).toEqual([]);
		expect(action.shortPresses).toBe(0);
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

describe("grain axis cycling", () => {
	it("cycles through x, y, z and back to x", () => {
		expect(nextAxis("x")).toBe("y");
		expect(nextAxis("y")).toBe("z");
		expect(nextAxis("z")).toBe("x");
	});

	it("normalizes selections regardless of order and duplicates", () => {
		expect(selectionKey([9, 2, 9, 4])).toEqual([2, 4, 9]);
	});

	it("starts a new project on X", () => {
		expect(chooseGrainAxis({}, { project: "bench.bup", lastSelection: [1], selection: [1] })).toBe("x");
	});

	it("assigns the remembered axis to a new selection", () => {
		expect(chooseGrainAxis({ project: "bench.bup", axis: "z" }, { project: "bench.bup", lastSelection: [1], selection: [2] })).toBe("z");
	});

	it("advances the axis on a repeated press with the same selection", () => {
		expect(chooseGrainAxis({ project: "bench.bup", axis: "x" }, { project: "bench.bup", lastSelection: [1, 2], selection: [2, 1] })).toBe("y");
		expect(chooseGrainAxis({ project: "bench.bup", axis: "y" }, { project: "bench.bup", lastSelection: [1], selection: [1] })).toBe("z");
		expect(chooseGrainAxis({ project: "bench.bup", axis: "z" }, { project: "bench.bup", lastSelection: [1], selection: [1] })).toBe("x");
	});

	it("resets to X when the project changes", () => {
		expect(chooseGrainAxis({ project: "other.bup", axis: "z" }, { project: "bench.bup", lastSelection: [1], selection: [1] })).toBe("x");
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
