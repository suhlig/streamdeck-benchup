import { describe, expect, it } from "vitest";

import {
	extractInUseMaterials,
	MATERIAL_SLOT_COUNT,
	materialDimensions,
	materialSlotValue,
	reconcileMaterialSlots,
	rememberedSlots,
	type InUseMaterial,
} from "../src/actions/material-slots.js";
import type { SceneResult } from "../src/benchup/types.js";

function material(id: string, name: string): InUseMaterial {
	return { id, name };
}

describe("in-use materials", () => {
	it("extracts distinct materials referenced by scene objects", () => {
		const scene: SceneResult = {
			stock_catalog: [
				{ id: "birch", name: "Birch Ply", thickness_mm: 18, width_mm: 1220, length_mm: 2440 },
				{ id: "mdf", name: "MDF", thickness_mm: 12 },
				{ id: "unused", name: "Unused Stock", thickness_mm: 25 },
			],
			objects: [
				{ id: 1, material: { id: "birch", name: "Stale Name" } },
				{ id: 2, material: { id: "birch", name: "Birch Ply" } },
				{ id: 3, material: { id: "mdf", name: "MDF" } },
				{ id: 4, material: { id: "walnut", name: "Walnut" } },
				{ id: 5, material: null },
				{ id: 6 },
			],
		};

		expect(extractInUseMaterials(scene)).toEqual([
			{ id: "birch", name: "Birch Ply", thickness_mm: 18, width_mm: 1220, length_mm: 2440 },
			{ id: "mdf", name: "MDF", thickness_mm: 12, width_mm: undefined, length_mm: undefined },
			{ id: "walnut", name: "Walnut", thickness_mm: undefined, width_mm: undefined, length_mm: undefined },
		]);
	});

	it("accepts the defensive string material form", () => {
		const scene: SceneResult = {
			stock_catalog: [
				{ id: "u-1", name: "Oak", thickness_mm: 20 },
				{ id: "u-2", name: "Pine", thickness_mm: 18 },
			],
			objects: [
				{ id: 1, material: "u-1" },
				{ id: 2, material: "pine" },
				{ id: 3, material: "Unknown" },
			],
		};

		expect(extractInUseMaterials(scene).map((entry) => [entry.id, entry.name])).toEqual([
			["u-1", "Oak"],
			["u-2", "Pine"],
			["Unknown", "Unknown"],
		]);
	});

	it("formats compact stock dimensions for the secondary line", () => {
		expect(materialDimensions({ id: "a", name: "A", thickness_mm: 18, width_mm: 600, length_mm: 400 })).toBe("18×600×400 mm");
		expect(materialDimensions({ id: "a", name: "A", thickness_mm: 18.5 })).toBe("18.5 mm");
		expect(materialDimensions({ id: "a", name: "A" })).toBeUndefined();
	});
});

describe("material slot reconciliation", () => {
	it("assigns new materials to slots sorted case-insensitively by name with id as tie-breaker", () => {
		const result = reconcileMaterialSlots(
			{},
			"project.bup",
			[material("id-3", "pine"), material("id-2", "Oak"), material("id-1", "oak")],
		);
		expect(result.slots).toEqual({ "0": "id-1", "1": "id-2", "2": "id-3" });
		expect(result.changed).toBe(true);
		expect(result.overflow).toEqual([]);
	});

	it("keeps existing slots stable when a new material sorts earlier", () => {
		const result = reconcileMaterialSlots(
			{ project: "project.bup", slots: { "0": "pine", "1": "oak" } },
			"project.bup",
			[material("ash", "Ash"), material("oak", "Oak"), material("pine", "Pine")],
		);
		expect(result.slots).toEqual({ "0": "pine", "1": "oak", "2": "ash" });
	});

	it("drops materials that leave use and gives their slots to new materials", () => {
		const result = reconcileMaterialSlots(
			{ project: "project.bup", slots: { "0": "old", "1": "keep" } },
			"project.bup",
			[material("alpha", "Alpha"), material("keep", "Keep"), material("beta", "Beta")],
		);
		expect(result.slots).toEqual({ "0": "alpha", "1": "keep", "2": "beta" });
	});

	it("resets the remembered map when the project changes", () => {
		const result = reconcileMaterialSlots(
			{ project: "other.bup", slots: { "0": "z", "1": "a" } },
			"project.bup",
			[material("a", "Alpha"), material("z", "Zeta")],
		);
		expect(result.slots).toEqual({ "0": "a", "1": "z" });
		expect(result.changed).toBe(true);
	});

	it("ignores invalid slot keys, duplicate slots, and duplicate materials", () => {
		const result = reconcileMaterialSlots(
			{ project: "project.bup", slots: { "0": "a", "1": "a", "2": "b", "13": "b", "-1": "b" } },
			"project.bup",
			[material("a", "A"), material("b", "B")],
		);
		expect(result.slots).toEqual({ "0": "a", "2": "b" });
		expect(rememberedSlots({ "0": "a", "13": "b", "-1": "b", bad: "c" })).toEqual({ "0": "a" });
	});

	it("reports overflow beyond thirteen slots and leaves the map unchanged when nothing moved", () => {
		const materials = Array.from({ length: MATERIAL_SLOT_COUNT + 2 }, (_, index) =>
			material(`id-${String(index).padStart(2, "0")}`, `Material ${String(index).padStart(2, "0")}`),
		);
		const first = reconcileMaterialSlots({}, "project.bup", materials);
		expect(Object.keys(first.slots)).toHaveLength(MATERIAL_SLOT_COUNT);
		expect(first.slots["12"]).toBe("id-12");
		expect(first.overflow.map((entry) => entry.id)).toEqual(["id-13", "id-14"]);

		const second = reconcileMaterialSlots(
			{ project: first.project, slots: first.slots },
			"project.bup",
			materials,
		);
		expect(second.changed).toBe(false);
		expect(second.slots).toEqual(first.slots);
	});
});

describe("material slot setting", () => {
	it("reads zero-based slots from 0 to 12 and falls back to slot 0", () => {
		expect(materialSlotValue(0)).toBe(0);
		expect(materialSlotValue("5")).toBe(5);
		expect(materialSlotValue(12)).toBe(12);
		expect(materialSlotValue(13)).toBe(0);
		expect(materialSlotValue(-1)).toBe(0);
		expect(materialSlotValue(1.5)).toBe(0);
		expect(materialSlotValue("not a slot")).toBe(0);
		expect(materialSlotValue(undefined)).toBe(0);
	});
});
