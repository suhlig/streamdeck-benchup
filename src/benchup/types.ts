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
	object_count?: number;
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

export type CutListPiece = {
	ids?: number[];
	length_mm?: number;
	material?: string;
	names?: string[];
	quantity?: number;
	thickness_mm?: number;
	width_mm?: number;
};

export type CutListResult = {
	ok?: boolean;
	materials?: CutListMaterial[];
	pieces?: CutListPiece[];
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

