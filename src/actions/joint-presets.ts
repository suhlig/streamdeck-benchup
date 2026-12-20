import type { JointKind, JointParams } from "../benchup/types.js";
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
