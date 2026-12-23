import type { JointKind, JointParams } from "../benchup/types.js";
import { shortError } from "../benchup/errors.js";
import { volumeOf, thicknessOf, type ObjectBounds } from "../benchup/selection.js";
import { booleanValue, choiceValue, numberValue, stringValue } from "./settings.js";

export type JointSettings = {
	preset?: string;
	kind?: string;
	swapRoles?: boolean;
	widthRatio?: number | string;
	heightRatio?: number | string;
	dovetails?: number | string;
	fingers?: number | string;
	taperDegrees?: number | string;
	clearanceMm?: number | string;
	pocketWidthMm?: number | string;
	pocketThicknessMm?: number | string;
	pocketDepthMm?: number | string;
	pocketCount?: number | string;
	trim?: string;
	keepEnd?: string;
};

export type JointPreset = {
	id: string;
	label: string;
	short: string;
	kind: JointKind;
	params?: JointParams;
};

export const JOINT_KINDS: readonly JointKind[] = [
	"tongue_groove",
	"mortise_tenon",
	"dovetail",
	"finger",
	"half_lap",
	"rabbet",
	"biscuit",
	"domino",
	"groove",
	"loose_tongue",
];

export const JOINT_PRESETS: readonly JointPreset[] = [
	{ id: "shelf-groove", label: "Shelf groove", short: "GROOVE", kind: "tongue_groove" },
	{ id: "mortise-tenon", label: "Mortise & tenon", short: "TENON", kind: "mortise_tenon", params: { width_ratio: 0.33, height_ratio: 0.75 } },
	{ id: "dovetail", label: "Dovetail", short: "DOVETAIL", kind: "dovetail", params: { dovetails: 4, width_ratio: 0.5, taper_degrees: 8 } },
	{ id: "finger", label: "Finger joint", short: "FINGER", kind: "finger", params: { fingers: 4 } },
	{ id: "half-lap", label: "Half-lap", short: "HALF-LAP", kind: "half_lap" },
	{ id: "rabbet", label: "Rabbet", short: "RABBET", kind: "rabbet" },
	{
		id: "biscuit",
		label: "Lamello / biscuit",
		short: "BISCUIT",
		kind: "biscuit",
		params: { pocket_width_mm: 30, pocket_thickness_mm: 4, pocket_depth_mm: 10, pocket_count: 1 },
	},
	{
		id: "domino",
		label: "Domino / loose tenon",
		short: "DOMINO",
		kind: "domino",
		params: { pocket_width_mm: 20, pocket_thickness_mm: 6, pocket_depth_mm: 20, pocket_count: 1 },
	},
	{ id: "groove", label: "Groove", short: "GROOVE", kind: "groove", params: { pocket_thickness_mm: 6, pocket_depth_mm: 10 } },
	{ id: "loose-tongue", label: "Groove and loose tongue", short: "SPLINE", kind: "loose_tongue", params: { pocket_thickness_mm: 6, pocket_depth_mm: 10 } },
];

export const CUSTOM_PRESET: JointPreset = { id: "custom", label: "Custom", short: "JOINT", kind: "tongue_groove" };

const SHORT_BY_KIND: Record<JointKind, string> = {
	tongue_groove: "GROOVE",
	mortise_tenon: "TENON",
	dovetail: "DOVETAIL",
	finger: "FINGER",
	half_lap: "HALF-LAP",
	rabbet: "RABBET",
	biscuit: "BISCUIT",
	domino: "DOMINO",
	groove: "GROOVE",
	loose_tongue: "SPLINE",
};

export type ResolvedJoint = {
	presetId: string;
	label: string;
	short: string;
	kind: JointKind;
	params: JointParams;
};

function isJointKind(value: unknown): value is JointKind {
	return typeof value === "string" && (JOINT_KINDS as readonly string[]).includes(value);
}

function setNumber(target: JointParams, key: keyof JointParams, value: number | undefined): void {
	if (value !== undefined) {
		(target as Record<string, unknown>)[key] = value;
	}
}

export type JointFailure = {
	main: string;
	sub: string;
	message?: string;
	hint?: string;
};

const LOOSE_INSERT_KINDS: readonly JointKind[] = ["biscuit", "domino", "loose_tongue"];

/** Joints whose pockets are measured from the middle of the overlap. */
export const POCKET_JOINT_KINDS: readonly JointKind[] = ["biscuit", "domino", "groove", "loose_tongue"];

export const SEAM_OVERLAP_MM = 0.1;
const TOUCH_EPS_MM = 0.001;

export function isPocketJointKind(kind: JointKind): boolean {
	return POCKET_JOINT_KINDS.includes(kind);
}

export type TouchRelation =
	| { kind: "overlap" }
	| { kind: "touch"; axis: 0 | 1 | 2 }
	| { kind: "gap" }
	| { kind: "other" };

export function touchRelation(first: ObjectBounds, second: ObjectBounds): TouchRelation {
	const deltas = [0, 1, 2].map((axis) => Math.min(first.max[axis]!, second.max[axis]!) - Math.max(first.min[axis]!, second.min[axis]!));
	if (deltas.every((delta) => delta > TOUCH_EPS_MM)) {
		return { kind: "overlap" };
	}
	if (deltas.some((delta) => delta < -TOUCH_EPS_MM)) {
		return { kind: "gap" };
	}
	const touching = deltas.flatMap((delta, axis) => (Math.abs(delta) <= TOUCH_EPS_MM ? [axis] : []));
	const positive = deltas.filter((delta) => delta > TOUCH_EPS_MM).length;
	if (touching.length === 1 && positive === 2) {
		return { kind: "touch", axis: touching[0] as 0 | 1 | 2 };
	}
	return { kind: "other" };
}

/** The board whose end fits within the other board's face at the touching axis. */
export function touchingCarrier(
	first: { id: number; bounds: ObjectBounds },
	second: { id: number; bounds: ObjectBounds },
	axis: 0 | 1 | 2,
): number | undefined {
	const fits = (inner: ObjectBounds, outer: ObjectBounds) =>
		[0, 1, 2].every((index) => index === axis || (inner.min[index]! >= outer.min[index]! - TOUCH_EPS_MM && inner.max[index]! <= outer.max[index]! + TOUCH_EPS_MM));
	const firstFits = fits(first.bounds, second.bounds);
	const secondFits = fits(second.bounds, first.bounds);
	if (firstFits === secondFits) {
		return undefined;
	}
	return firstFits ? first.id : second.id;
}

export type JointExtension = {
	boardId: number;
	sizeMm: [number, number, number];
	anchor: "min" | "max";
	axis: 0 | 1 | 2;
	extendsMax: boolean;
	planeMm: number;
	distanceMm: number;
};

/** Extend the entering board by a tiny seam overlap into the receiver. */
export function seamExtension(
	carrier: { id: number; bounds: ObjectBounds },
	receiver: { id: number; bounds: ObjectBounds },
	axis: 0 | 1 | 2,
	overlapMm = SEAM_OVERLAP_MM,
): JointExtension {
	const carrierMaxAtPlane = Math.abs(carrier.bounds.max[axis] - receiver.bounds.min[axis]) <= TOUCH_EPS_MM;
	const carrierMinAtPlane = Math.abs(carrier.bounds.min[axis] - receiver.bounds.max[axis]) <= TOUCH_EPS_MM;
	const carrierCenter = (carrier.bounds.min[axis] + carrier.bounds.max[axis]) / 2;
	const receiverCenter = (receiver.bounds.min[axis] + receiver.bounds.max[axis]) / 2;
	const extendsMax = carrierMaxAtPlane !== carrierMinAtPlane ? carrierMaxAtPlane : carrierCenter <= receiverCenter;
	const size: [number, number, number] = [carrier.bounds.size[0], carrier.bounds.size[1], carrier.bounds.size[2]];
	size[axis] = Number((size[axis] + overlapMm).toFixed(4));
	return {
		boardId: carrier.id,
		sizeMm: size,
		anchor: extendsMax ? "min" : "max",
		axis,
		extendsMax,
		planeMm: extendsMax ? carrier.bounds.max[axis] : carrier.bounds.min[axis],
		distanceMm: overlapMm,
	};
}

export type ExtensionFace = {
	id: number;
	normal?: number[];
	center_mm?: number[];
	area_mm2?: number;
};

/** The carrier's outward-facing end face at the touching plane, if identifiable. */
export function extensionFace(faces: readonly ExtensionFace[], axis: 0 | 1 | 2, extendsMax: boolean, planeMm: number): number | undefined {
	const sign = extendsMax ? 1 : -1;
	return faces
		.filter((face) => {
			const normal = face.normal;
			const center = face.center_mm;
			return normal !== undefined && center !== undefined && normal[axis]! * sign >= 0.9 && Math.abs(center[axis]! - planeMm) <= 0.01;
		})
		.sort((left, right) => (right.area_mm2 ?? 0) - (left.area_mm2 ?? 0))[0]?.id;
}

/** Turn common BenchUp joint refusals into concise text that fits on a key. */
export function jointFailure(error: unknown, kind?: JointKind): JointFailure {
	const message = error instanceof Error ? error.message : String(error);
	if (/do not touch/i.test(message)) {
		return { main: "GAP", sub: "bring faces in" };
	}
	if (/do not overlap/i.test(message)) {
		if (kind !== undefined && LOOSE_INSERT_KINDS.includes(kind)) {
			return {
				main: "NO OVERLAP",
				sub: "faces must meet",
				message: "these boards do not overlap",
				hint: "Check that the faces touch; the plugin adds the 0.1 mm seam overlap automatically.",
			};
		}
		return { main: "NO OVERLAP", sub: "Move A into B" };
	}
	if (/no orientation of this joint fits/i.test(message)) {
		return { main: "NO FIT", sub: "check params" };
	}
	if (/select exactly two/i.test(message)) {
		return { main: "SELECT 2", sub: "two boards" };
	}
	return { main: "ERR", sub: shortError(error, 18) };
}

export function resolveJointSettings(settings: JointSettings = {}): ResolvedJoint {
	const presetId = stringValue(settings.preset) ?? JOINT_PRESETS[0]!.id;
	const preset = JOINT_PRESETS.find((entry) => entry.id === presetId) ?? (presetId === CUSTOM_PRESET.id ? CUSTOM_PRESET : JOINT_PRESETS[0]!);
	const kindFromSettings = settings.kind;
	const isCustom = preset.id === CUSTOM_PRESET.id;
	const kind: JointKind = isCustom && isJointKind(kindFromSettings) ? kindFromSettings : preset.kind;
	const params: JointParams = { ...(preset.params ?? {}) };

	setNumber(params, "width_ratio", numberValue(settings.widthRatio));
	setNumber(params, "height_ratio", numberValue(settings.heightRatio));
	setNumber(params, "dovetails", numberValue(settings.dovetails));
	setNumber(params, "fingers", numberValue(settings.fingers));
	setNumber(params, "taper_degrees", numberValue(settings.taperDegrees));
	setNumber(params, "clearance_mm", numberValue(settings.clearanceMm));
	setNumber(params, "pocket_width_mm", numberValue(settings.pocketWidthMm));
	setNumber(params, "pocket_thickness_mm", numberValue(settings.pocketThicknessMm));
	setNumber(params, "pocket_depth_mm", numberValue(settings.pocketDepthMm));
	setNumber(params, "pocket_count", numberValue(settings.pocketCount));
	if (stringValue(settings.trim) !== undefined) {
		params.trim = choiceValue(settings.trim, ["none", "a", "b"] as const, "none");
	}
	if (stringValue(settings.keepEnd) !== undefined) {
		params.keep_end = choiceValue(settings.keepEnd, ["lower", "upper"] as const, "lower");
	}

	const short = isCustom || kind !== preset.kind ? SHORT_BY_KIND[kind] : preset.short;
	const label = isCustom || kind !== preset.kind ? kind.replace(/_/g, " ") : preset.label;
	return { presetId: preset.id, label, short, kind, params };
}

export type RoleCandidate = {
	id: number;
	bounds: ObjectBounds;
	name?: string;
};

/**
 * Guess which selected board carries the joint (a) and which receives it (b).
 * The thinner board is the usual carrier (shelf into side, apron into leg, back into side,
 * drawer side into front). Equal thickness falls back to the smaller board.
 */
export function chooseJointRoles(first: RoleCandidate, second: RoleCandidate, swap = false): { a: number; b: number } {
	const firstThickness = thicknessOf(first.bounds);
	const secondThickness = thicknessOf(second.bounds);
	let carrier = first;
	let receiver = second;

	if (secondThickness < firstThickness - 0.5) {
		carrier = second;
		receiver = first;
	} else if (Math.abs(secondThickness - firstThickness) <= 0.5 && volumeOf(second.bounds) < volumeOf(first.bounds)) {
		carrier = second;
		receiver = first;
	}

	if (booleanValue(swap)) {
		return { a: receiver.id, b: carrier.id };
	}
	return { a: carrier.id, b: receiver.id };
}
