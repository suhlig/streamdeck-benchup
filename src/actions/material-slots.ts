import type { SceneObject, SceneResult, StockMaterial } from "../benchup/types.js";
import { numberValue } from "./settings.js";

export const MATERIAL_SLOT_COUNT = 13;

export type InUseMaterial = {
	id: string;
	name: string;
	thickness_mm?: number;
	width_mm?: number;
	length_mm?: number;
};

function text(value: unknown): string | undefined {
	return typeof value === "string" && value.trim().length > 0 ? value.trim() : undefined;
}

function finiteNumber(value: unknown): number | undefined {
	const parsed = numberValue(value);
	return parsed !== undefined && Number.isFinite(parsed) ? parsed : undefined;
}

function compareMaterials(left: InUseMaterial, right: InUseMaterial): number {
	const leftName = left.name.toLowerCase();
	const rightName = right.name.toLowerCase();
	if (leftName !== rightName) {
		return leftName < rightName ? -1 : 1;
	}
	if (left.id === right.id) {
		return 0;
	}
	return left.id < right.id ? -1 : 1;
}

function materialFromStock(id: string, stock: StockMaterial | undefined, fallbackName: string | undefined): InUseMaterial {
	return {
		id,
		name: text(stock?.name) ?? text(fallbackName) ?? id,
		thickness_mm: finiteNumber(stock?.thickness_mm),
		width_mm: finiteNumber(stock?.width_mm),
		length_mm: finiteNumber(stock?.length_mm),
	};
}

/**
 * Collects distinct stock materials referenced by at least one scene object.
 * Names and dimensions come from the stock catalog, falling back to the material
 * summary on the object. The id is the binding key; a defensive string form is
 * looked up in the catalog by id first and then by name.
 */
export function extractInUseMaterials(scene: SceneResult): InUseMaterial[] {
	const catalog = scene.stock_catalog ?? [];
	const byId = new Map<string, StockMaterial>();
	const byName = new Map<string, StockMaterial>();
	for (const stock of catalog) {
		const id = text(stock.id);
		if (!id) {
			continue;
		}
		byId.set(id, stock);
		const name = text(stock.name);
		if (name && !byName.has(name.toLowerCase())) {
			byName.set(name.toLowerCase(), stock);
		}
	}

	const found = new Map<string, InUseMaterial>();
	const add = (id: string, fallbackName: string | undefined): void => {
		if (!found.has(id)) {
			found.set(id, materialFromStock(id, byId.get(id), fallbackName));
		}
	};

	for (const object of scene.objects ?? []) {
		const material: SceneObject["material"] = object.material;
		if (typeof material === "string") {
			const raw = material.trim();
			if (!raw) {
				continue;
			}
			const stock = byId.get(raw) ?? byName.get(raw.toLowerCase());
			if (stock) {
				const stockId = text(stock.id);
				if (stockId) {
					add(stockId, text(stock.name) ?? raw);
				}
			} else {
				add(raw, raw);
			}
			continue;
		}
		if (material && typeof material === "object") {
			const id = text(material.id);
			if (id) {
				add(id, text(material.name));
			}
		}
	}

	return [...found.values()].sort(compareMaterials);
}

/**
 * Reads the stored slot map defensively, dropping non-string values, duplicate
 * slots, and slot numbers outside the supported range.
 */
export function rememberedSlots(raw: unknown, slotCount = MATERIAL_SLOT_COUNT): Record<string, string> {
	const slots: Record<string, string> = {};
	if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
		return slots;
	}
	for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
		const slot = numberValue(key);
		const id = text(value);
		if (slot === undefined || !Number.isInteger(slot) || slot < 0 || slot >= slotCount || !id) {
			continue;
		}
		const normalizedKey = String(slot);
		if (slots[normalizedKey] === undefined) {
			slots[normalizedKey] = id;
		}
	}
	return slots;
}

export type MaterialSlotMemory = {
	project?: string;
	slots?: unknown;
};

export type MaterialSlotReconcile = {
	project: string;
	slots: Record<string, string>;
	overflow: InUseMaterial[];
	changed: boolean;
};

function sameSlots(left: Record<string, string>, right: Record<string, string>): boolean {
	const leftKeys = Object.keys(left);
	const rightKeys = Object.keys(right);
	if (leftKeys.length !== rightKeys.length) {
		return false;
	}
	return leftKeys.every((key) => right[key] === left[key]);
}

/**
 * Reconciles remembered slot bindings with the project's in-use materials.
 * A material still in use keeps its slot, a material no longer in use loses it,
 * and newly in-use materials take the lowest-numbered free slots, ordered by
 * name case-insensitively with id as tie-breaker. A project change resets the map.
 */
export function reconcileMaterialSlots(
	memory: MaterialSlotMemory,
	project: string | undefined,
	materials: InUseMaterial[],
	slotCount = MATERIAL_SLOT_COUNT,
): MaterialSlotReconcile {
	const projectKey = project ?? "";
	const previousProject = memory.project ?? "";
	const sameProject = previousProject === projectKey;
	const before = sameProject ? rememberedSlots(memory.slots, slotCount) : {};
	const unique = [...new Map(materials.map((material) => [material.id, material])).values()];
	const byId = new Map(unique.map((material) => [material.id, material]));

	const slots: Record<string, string> = {};
	const used = new Set<string>();
	for (const key of Object.keys(before).sort((left, right) => Number(left) - Number(right))) {
		const id = before[key]!;
		if (!byId.has(id) || used.has(id)) {
			continue;
		}
		slots[key] = id;
		used.add(id);
	}

	const free: number[] = [];
	for (let slot = 0; slot < slotCount; slot += 1) {
		if (slots[String(slot)] === undefined) {
			free.push(slot);
		}
	}

	const pending = unique.filter((material) => !used.has(material.id)).sort(compareMaterials);
	const overflow: InUseMaterial[] = [];
	let freeIndex = 0;
	for (const material of pending) {
		if (freeIndex < free.length) {
			slots[String(free[freeIndex]!)] = material.id;
			freeIndex += 1;
		} else {
			overflow.push(material);
		}
	}

	const changed = previousProject !== projectKey || !sameSlots(before, slots);
	return { project: projectKey, slots, overflow, changed };
}

/** Zero-based slot setting; missing or out-of-range values fall back to slot 0. */
export function materialSlotValue(value: unknown, slotCount = MATERIAL_SLOT_COUNT): number {
	const slot = numberValue(value);
	if (slot === undefined || !Number.isInteger(slot) || slot < 0 || slot >= slotCount) {
		return 0;
	}
	return slot;
}

function formatMeasure(value: number): string {
	return Number.isInteger(value) ? String(value) : String(Number(value.toFixed(1)));
}

/** Compact stock dimensions for the secondary line: thickness or thickness×width×length. */
export function materialDimensions(material: InUseMaterial): string | undefined {
	const measures = [material.thickness_mm, material.width_mm, material.length_mm]
		.filter((value): value is number => value !== undefined && Number.isFinite(value) && value > 0)
		.map(formatMeasure);
	return measures.length > 0 ? `${measures.join("×")} mm` : undefined;
}
