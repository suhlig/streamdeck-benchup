import { describe, expect, it } from "vitest";

import { VIEWPORT_MODES, viewportMode, viewportSpec } from "../src/actions/viewport-mode.js";

describe("viewport mode", () => {
	it("defaults to fitting the model", () => {
		expect(viewportMode()).toBe("fit-model");
		expect(viewportMode({})).toBe("fit-model");
		expect(viewportMode({ mode: "bogus" })).toBe("fit-model");
	});

	it("accepts every supported mode", () => {
		for (const mode of VIEWPORT_MODES) {
			expect(viewportMode({ mode })).toBe(mode);
		}
	});

	it("maps each mode to its live BenchUp tool and a distinct main label", () => {
		expect(viewportSpec("fit-model")).toEqual({ tool: "fit_view", main: "Model", sub: "fit all" });
		expect(viewportSpec("fit-selection")).toEqual({ tool: "fit_selection_view", main: "Selection", sub: "fit selected" });
		expect(viewportSpec("center-origin")).toEqual({ tool: "center_view_on_origin", main: "Origin", sub: "center" });
		const mains = VIEWPORT_MODES.map((mode) => viewportSpec(mode).main);
		expect(new Set(mains).size).toBe(mains.length);
	});
});
