export type Vec3 = [number, number, number];

export type Bounds = {
	min?: number[];
	max?: number[];
	size?: number[];
};

export type MaterialSummary = {
	id?: string;
	name?: string;
};

export type SceneObject = {
	id: number;
	name?: string;
	kind?: string;
	parent?: number | null;
	bounds_mm?: Bounds;
	size_mm?: number[];
	grain?: string | null;
	material?: string | MaterialSummary | null;
	tag?: string | null;
	definition?: string | null;
};

export type SceneJoint = {
	id: number;
	a?: number;
	b?: number;
	kind?: string;
};

export type StockMaterial = {
	id: string;
	name?: string;
	thickness_mm?: number;
	width_mm?: number;
	length_mm?: number;
	note?: string;
};

export type SceneResult = {
	ok?: boolean;
	project?: {
		name?: string;
		file?: string;
	};
	document?: {
		name?: string;
	};
	selection?: unknown[];
	objects?: SceneObject[];
	joints?: SceneJoint[];
	stock_catalog?: StockMaterial[];
	object_count?: number;
	listed_count?: number;
	selection_total?: number;
};

export type SelectionResult = {
	ok?: boolean;
	selection?: unknown[];
	objects?: SceneObject[];
};

export type CheckIssue = {
	ids?: number[];
	kind?: string;
	message?: string;
	severity?: string;
};

export type CheckModelResult = {
	ok?: boolean;
	passed?: boolean;
	boards?: number;
	errors?: number;
	warnings?: number;
	issues?: CheckIssue[];
	existing_issues?: number;
	existing_by_kind?: Record<string, number>;
	joints?: {
		failing?: unknown[];
		ok?: number;
		total?: number;
	};
};

export type CutListMaterial = {
	area_m2?: number;
	material?: string;
	pieces?: number;
	volume_m3?: number;
	note?: string;
};


export type EstimateResult = {
	ok?: boolean;
	hint?: string;
	boards?: number;
	finished_boards?: number;
	total?: {
		elapsed_hours?: number;
		work_hours?: number;
		work_minutes?: number;
		wait_minutes?: number;
	};
	wood?: CutListMaterial[];
};

export type UndoResult = {
	ok?: boolean;
	undone?: string;
	redone?: string;
};

export type ViewportResult = {
	ok?: boolean;
	framed?: boolean;
	reason?: string;
	note?: string;
};

export type BatchCall = {
	tool: string;
	arguments?: Record<string, unknown>;
};

export type BatchResult<T = Record<string, unknown>> = {
	ok?: boolean;
	results?: T[];
};

export type JointKind =
	| "mortise_tenon"
	| "half_lap"
	| "tongue_groove"
	| "rabbet"
	| "dovetail"
	| "finger"
	| "biscuit"
	| "domino"
	| "groove"
	| "loose_tongue";

export type JointParams = {
	depth_axis?: number;
	width_axis?: number;
	width_ratio?: number;
	height_ratio?: number;
	fingers?: number;
	dovetails?: number;
	taper_degrees?: number;
	clearance_mm?: number;
	pocket_width_mm?: number;
	pocket_thickness_mm?: number;
	pocket_depth_mm?: number;
	pocket_count?: number;
	trim?: "none" | "a" | "b";
	keep_end?: "lower" | "upper";
	trim_axis?: number;
};

export type AddJointResult = {
	ok?: boolean;
	joint_id?: number;
	a?: number;
	b?: number;
	orientation?: {
		depth_axis?: number;
		width_axis?: number;
	};
	modified?: number[];
	objects?: SceneObject[];
};

export type ObjectFace = {
	id: number;
	normal?: number[];
	facing?: string;
	center_mm?: number[];
	area_mm2?: number;
};

export type ObjectDetail = {
	ok?: boolean;
	faces?: ObjectFace[];
};

export type FlipJointResult = {
	ok?: boolean;
	modified?: number[];
	objects?: SceneObject[];
};

export type CreateCopyResult = {
	ok?: boolean;
	created?: number[];
	modified?: number[];
	objects?: SceneObject[];
};

export type MoveResult = {
	ok?: boolean;
	modified?: number[];
	objects?: SceneObject[];
};

export type DistributeResult = {
	ok?: boolean;
	gap_mm?: number;
	modified?: number[];
	positions?: Array<{
		id: number;
		min_mm?: number;
		max_mm?: number;
	}>;
};

export type ListStockMaterialsResult = {
	ok?: boolean;
	materials?: StockMaterial[];
	note?: string;
};

export type SetGrainResult = {
	ok?: boolean;
	modified?: number[];
	objects?: SceneObject[];
};

export type SetMaterialResult = {
	ok?: boolean;
	modified?: number[];
	objects?: SceneObject[];
};

export type TagResult = {
	ok?: boolean;
	modified?: number[];
	objects?: SceneObject[];
};
