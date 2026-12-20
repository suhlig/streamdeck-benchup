import type { BenchUpClient } from "./client.js";
import type { SceneObject, SceneResult, SelectionResult, Vec3 } from "./types.js";

export type Axis = "x" | "y" | "z";

export const AXES: readonly Axis[] = ["x", "y", "z"];

export function axisIndex(axis: Axis): 0 | 1 | 2 {
	return axis === "x" ? 0 : axis === "y" ? 1 : 2;
}

export function isAxis(value: unknown): value is Axis {
	return value === "x" || value === "y" || value === "z";
}

function entryId(entry: unknown): number | undefined {
	if (typeof entry === "number" && Number.isInteger(entry)) {
		return entry;
	}
	if (typeof entry === "string" && /^\d+$/.test(entry.trim())) {
		return Number(entry.trim());
	}
	if (entry && typeof entry === "object") {
		const record = entry as Record<string, unknown>;
		for (const key of ["id", "object_id", "entity_id", "target_id"]) {
			const value = record[key];
			if (typeof value === "number" && Number.isInteger(value)) {
				return value;
			}
			if (typeof value === "string" && /^\d+$/.test(value.trim())) {
				return Number(value.trim());
			}
		}
		for (const key of ["object", "entity", "joint", "group"]) {
			const nested = record[key];
			if (nested && typeof nested === "object") {
				const id = entryId(nested);
				if (id !== undefined) {
					return id;
				}
			}
		}
	}
	return undefined;
}

export function extractSelectionIds(result: unknown): number[] {
	if (!result || typeof result !== "object") {
		return [];
	}
	const record = result as Record<string, unknown>;
	const arrays = [record.selection, record.objects].filter((value): value is unknown[] => Array.isArray(value));
	for (const entries of arrays) {
		const ids = entries.map(entryId).filter((id): id is number => id !== undefined);
		if (ids.length > 0) {
			return [...new Set(ids)];
		}
	}
	return [];
}

export async function readSelectionIds(client: BenchUpClient): Promise<number[]> {
	const result = await client.callTool<SelectionResult>("get_selection", {});
	return extractSelectionIds(result);
}

export function projectKeyOf(scene: SceneResult): string | undefined {
	const file = typeof scene.project?.file === "string" ? scene.project.file.trim() : "";
	if (file.length > 0) {
		return file;
	}
	const name = typeof scene.project?.name === "string" ? scene.project.name.trim() : "";
	return name.length > 0 ? name : undefined;
}

export async function readSelectedObjects(
	client: BenchUpClient,
): Promise<{ ids: number[]; objects: SceneObject[]; project?: string }> {
	const ids = await readSelectionIds(client);
	if (ids.length === 0) {
		return { ids, objects: [] };
	}
	const scene = await client.callTool<SceneResult>("get_scene", {
		ids,
		fields: ["name", "kind", "bounds_mm", "size_mm", "grain", "material", "tag"],
	});
	const selected = new Set(ids);
	const objects = (scene.objects ?? []).filter((object) => selected.has(object.id));
	return { ids, objects, project: projectKeyOf(scene) };
}

export type ObjectBounds = {
	min: Vec3;
	max: Vec3;
	size: Vec3;
};

function vec3(value: unknown): Vec3 | undefined {
	if (!Array.isArray(value) || value.length < 3) {
		return undefined;
	}
	const numbers = value.slice(0, 3).map((entry) => (typeof entry === "number" && Number.isFinite(entry) ? entry : Number(entry)));
	if (numbers.some((entry) => !Number.isFinite(entry))) {
		return undefined;
	}
	return [numbers[0]!, numbers[1]!, numbers[2]!];
}

export function boundsOf(object: SceneObject): ObjectBounds | undefined {
	const raw = object.bounds_mm;
	if (raw) {
		const min = vec3(raw.min);
		const max = vec3(raw.max);
		if (min && max) {
			return {
				min,
				max,
				size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
			};
		}
	}
	const size = vec3(object.size_mm) ?? vec3(raw?.size);
	if (size) {
		return { min: [0, 0, 0], max: size, size };
	}
	return undefined;
}

export function volumeOf(bounds: ObjectBounds): number {
	return Math.abs(bounds.size[0] * bounds.size[1] * bounds.size[2]);
}

export function thicknessOf(bounds: ObjectBounds): number {
	return Math.min(Math.abs(bounds.size[0]), Math.abs(bounds.size[1]), Math.abs(bounds.size[2]));
}

export function centerAlong(bounds: ObjectBounds, axis: Axis): number {
	const index = axisIndex(axis);
	return (bounds.min[index] + bounds.max[index]) / 2;
}

export function rangeAlong(bounds: ObjectBounds, axis: Axis): { min: number; max: number } {
	const index = axisIndex(axis);
	return { min: bounds.min[index], max: bounds.max[index] };
}

export function overlapsAlong(a: ObjectBounds, b: ObjectBounds, axis: Axis): boolean {
	const first = rangeAlong(a, axis);
	const second = rangeAlong(b, axis);
	return Math.min(first.max, second.max) - Math.max(first.min, second.min) > 0.5;
}
