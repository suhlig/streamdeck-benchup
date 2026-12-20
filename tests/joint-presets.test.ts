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

	it("includes the pocket-based joint presets", () => {
		expect(resolveJointSettings({ preset: "biscuit" })).toEqual({
			presetId: "biscuit",
			label: "Lamello / biscuit",
			short: "BISCUIT",
			kind: "biscuit",
			params: { pocket_width_mm: 30, pocket_thickness_mm: 4, pocket_depth_mm: 10, pocket_count: 1 },
		});
		expect(resolveJointSettings({ preset: "domino" })).toEqual({
			presetId: "domino",
			label: "Domino / loose tenon",
			short: "DOMINO",
			kind: "domino",
			params: { pocket_width_mm: 20, pocket_thickness_mm: 6, pocket_depth_mm: 20, pocket_count: 1 },
		});
		for (const [presetId, kind] of [
			["groove", "groove"],
			["loose-tongue", "loose_tongue"],
		] as const) {
			const joint = resolveJointSettings({ preset: presetId });
			expect(joint.kind).toBe(kind);
			expect(joint.params).toEqual({ pocket_thickness_mm: 6, pocket_depth_mm: 10 });
		}
	});

	it("lets pocket parameters be overridden", () => {
		const joint = resolveJointSettings({
			preset: "domino",
			pocketWidthMm: 25,
			pocketThicknessMm: "6.5",
			pocketDepthMm: 30,
			pocketCount: "2",
			clearanceMm: "0.2",
		});
		expect(joint.params).toEqual({
			pocket_width_mm: 25,
			pocket_thickness_mm: 6.5,
			pocket_depth_mm: 30,
			pocket_count: 2,
			clearance_mm: 0.2,
		});
	});

	it("supports the pocket kinds as custom kinds", () => {
		for (const kind of ["biscuit", "domino", "groove", "loose_tongue"] as const) {
			const joint = resolveJointSettings({ preset: "custom", kind, pocketThicknessMm: 8, pocketDepthMm: 12 });
			expect(joint.kind).toBe(kind);
			expect(joint.label).toBe(kind.replace(/_/g, " "));
			expect(joint.params).toEqual({ pocket_thickness_mm: 8, pocket_depth_mm: 12 });
		}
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
