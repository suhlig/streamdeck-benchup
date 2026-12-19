import { describe, expect, it } from "vitest";

import { chooseJointRoles, resolveJointSettings } from "../src/actions/joint-presets.js";
import type { ObjectBounds } from "../src/benchup/selection.js";

function box(size: [number, number, number]): ObjectBounds {
	return { min: [0, 0, 0], max: size, size };
}

describe("resolveJointSettings", () => {
	it("uses the default shelf groove preset", () => {
		const joint = resolveJointSettings({});
		expect(joint.kind).toBe("tongue_groove");
		expect(joint.short).toBe("GROOVE");
		expect(joint.params).toEqual({});
	});

	it("applies recipe defaults for mortise and tenon", () => {
		const joint = resolveJointSettings({ preset: "mortise-tenon" });
		expect(joint.kind).toBe("mortise_tenon");
		expect(joint.params).toEqual({ width_ratio: 0.33, height_ratio: 0.75 });
	});

	it("lets explicit overrides replace preset params", () => {
		const joint = resolveJointSettings({
			preset: "dovetail",
			dovetails: 5,
			taperDegrees: 10,
			trim: "a",
			keepEnd: "upper",
		});
		expect(joint.params).toEqual({
			dovetails: 5,
			width_ratio: 0.5,
			taper_degrees: 10,
			trim: "a",
			keep_end: "upper",
		});
	});

	it("supports a custom kind", () => {
		const joint = resolveJointSettings({ preset: "custom", kind: "finger", fingers: 6 });
		expect(joint.kind).toBe("finger");
		expect(joint.short).toBe("FINGER");
		expect(joint.params).toEqual({ fingers: 6 });
	});
});

describe("chooseJointRoles", () => {
	it("makes the thinner board the carrier", () => {
		const side = { id: 1, bounds: box([400, 18, 1800]) };
		const back = { id: 2, bounds: box([1200, 6, 700]) };
		expect(chooseJointRoles(side, back)).toEqual({ a: 2, b: 1 });
	});

	it("breaks equal thickness by smaller volume", () => {
		const side = { id: 1, bounds: box([400, 18, 1800]) };
		const shelf = { id: 2, bounds: box([382, 18, 300]) };
		expect(chooseJointRoles(side, shelf)).toEqual({ a: 2, b: 1 });
	});

	it("swaps roles when requested", () => {
		const shelf = { id: 2, bounds: box([382, 18, 300]) };
		const side = { id: 1, bounds: box([400, 18, 1800]) };
		expect(chooseJointRoles(shelf, side, true)).toEqual({ a: 1, b: 2 });
	});
});
