import { choiceValue } from "./settings.js";

export const VIEWPORT_MODES = ["fit-model", "fit-selection", "center-origin"] as const;

export type ViewportMode = (typeof VIEWPORT_MODES)[number];

export type ViewportSettings = {
	mode?: string;
};

export type ViewportSpec = {
	tool: "fit_view" | "fit_selection_view" | "center_view_on_origin";
	main: string;
	sub: string;
};

const SPECS: Record<ViewportMode, ViewportSpec> = {
	"fit-model": { tool: "fit_view", main: "Model", sub: "fit all" },
	"fit-selection": { tool: "fit_selection_view", main: "Selection", sub: "fit selected" },
	"center-origin": { tool: "center_view_on_origin", main: "Origin", sub: "center" },
};

export function viewportMode(settings: ViewportSettings = {}): ViewportMode {
	return choiceValue(settings.mode, VIEWPORT_MODES, "fit-model");
}

export function viewportSpec(mode: ViewportMode): ViewportSpec {
	return SPECS[mode];
}
