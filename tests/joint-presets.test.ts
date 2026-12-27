import { describe, expect, it } from "vitest";

import {
	chooseJointRoles,
	extensionFace,
	JOINT_PRESETS,
	jointFailure,
	resolveJointSettings,
	seamExtension,
	touchRelation,
	touchingCarrier,
} from "../src/actions/joint-presets.js";
import type { ObjectBounds } from "../src/benchup/selection.js";

function box(size: [number, number, number]): ObjectBounds {
	return { min: [0, 0, 0], max: size, size };
}

describe("resolveJointSettings", () => {
	it("uses the default shelf groove preset", () => {
		const joint = resolveJointSettings({});
		expect(joint.kind).toBe("tongue_groove");
		expect(joint.short).toBe("T&G");
		expect(joint.params).toEqual({});
	});

	it("gives every joint preset a distinct short label", () => {
		const shorts = JOINT_PRESETS.map((preset) => preset.short);
		expect(new Set(shorts).size).toBe(shorts.length);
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

describe("jointFailure", () => {
	it("turns a zero-overlap refusal into an actionable key badge", () => {
		expect(jointFailure(new Error("these boards do not overlap"))).toEqual({ main: "NO OVERLAP", sub: "Move A into B" });
	});

	it("asks for a minimal nudge for loose-insert joints instead of a deep overlap", () => {
		for (const kind of ["biscuit", "domino", "loose_tongue"] as const) {
			const failure = jointFailure(new Error("these boards do not overlap"), kind);
			expect(failure.main).toBe("NO OVERLAP");
			expect(failure.sub).toBe("faces must meet");
			expect(failure.hint).toContain("0.1 mm");
		}
		expect(jointFailure(new Error("these boards do not overlap"), "groove")).toEqual({ main: "NO OVERLAP", sub: "Move A into B" });
	});

	it("reports a gap separately", () => {
		expect(jointFailure(new Error("These boards do not touch."))).toEqual({ main: "GAP", sub: "bring faces in" });
	});

	it("summarizes orientation refusals and selection mistakes", () => {
		expect(jointFailure(new Error("no orientation of this joint fits these boards"))).toEqual({ main: "NO FIT", sub: "check params" });
		expect(jointFailure(new Error("Select exactly two boards."))).toEqual({ main: "SELECT 2", sub: "two boards" });
	});

	it("falls back to a short error message", () => {
		expect(jointFailure(new Error("something unexpected went wrong here"))).toEqual({ main: "ERR", sub: "something unexpec…" });
	});
});

describe("touching boards for seam-based joints", () => {
	const post = { min: [160, -9, 0] as [number, number, number], max: [200, 9, 320] as [number, number, number], size: [40, 18, 320] as [number, number, number] };
	const rail = { min: [-160, -9, 90] as [number, number, number], max: [160, 9, 130] as [number, number, number], size: [320, 18, 40] as [number, number, number] };

	it("detects a face-to-face touch and the entering board", () => {
		expect(touchRelation(rail, post)).toEqual({ kind: "touch", axis: 0 });
		expect(touchingCarrier({ id: 185, bounds: rail }, { id: 132, bounds: post }, 0)).toBe(185);
		expect(touchingCarrier({ id: 132, bounds: post }, { id: 185, bounds: rail }, 0)).toBe(185);
	});

	it("extends the entering board by 0.1 mm into the receiver", () => {
		const extension = seamExtension({ id: 185, bounds: rail }, { id: 132, bounds: post }, 0);
		expect(extension).toMatchObject({
			boardId: 185,
			sizeMm: [320.1, 18, 40],
			anchor: "min",
			axis: 0,
			extendsMax: true,
			planeMm: 160,
			distanceMm: 0.1,
		});
		const faceId = extensionFace(
			[
				{ id: 127, normal: [-1, 0, 0], center_mm: [-160, 0, 110], area_mm2: 720 },
				{ id: 129, normal: [1, 0, 0], center_mm: [160, 0, 110], area_mm2: 720 },
			],
			extension.axis,
			extension.extendsMax,
			extension.planeMm,
		);
		expect(faceId).toBe(129);
	});

	it("does not extend boards that already overlap or have a gap", () => {
		const overlapping = { ...rail, max: [170, 9, 130] as [number, number, number], size: [330, 18, 40] as [number, number, number] };
		expect(touchRelation(overlapping, post)).toEqual({ kind: "overlap" });
		const gapped = { ...rail, max: [150, 9, 130] as [number, number, number], size: [310, 18, 40] as [number, number, number] };
		expect(touchRelation(gapped, post)).toEqual({ kind: "gap" });
	});
});
