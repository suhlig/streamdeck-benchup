import streamDeck, { action, type DidReceiveSettingsEvent, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import { BenchUpError } from "../benchup/errors.js";
import { boundsOf, centerAlong, readSelectedObjects, type Axis } from "../benchup/selection.js";
import type { DistributeResult, SceneResult } from "../benchup/types.js";
import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { distributeBounds } from "./distribute-bounds.js";
import { axisValue, choiceValue, numberValue } from "./settings.js";
import { COLORS, paintFailure, paintKey, paintSuccess } from "./ui.js";

type DistributeSettings = {
	axis?: string;
	mode?: string;
	ends?: string;
	fromMm?: number | string;
	toMm?: number | string;
};

type ResolvedSettings = {
	axis: Axis;
	mode: "gaps" | "centers";
	ends: "gap" | "flush";
	fromMm?: number;
	toMm?: number;
};

function resolveSettings(settings: DistributeSettings = {}): ResolvedSettings {
	return {
		axis: axisValue(settings.axis, "z"),
		mode: choiceValue(settings.mode, ["gaps", "centers"] as const, "gaps"),
		ends: choiceValue(settings.ends, ["gap", "flush"] as const, "gap"),
		fromMm: numberValue(settings.fromMm),
		toMm: numberValue(settings.toMm),
	};
}

function defaultBadge(settings: DistributeSettings) {
	const resolved = resolveSettings(settings);
	return { top: "Space", main: resolved.axis.toUpperCase(), sub: "even gaps", accent: COLORS.action };
}

function formatMm(value: number): string {
	const rounded = Math.round(value * 10) / 10;
	return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

@action({ UUID: "it.uhlig.benchup.distribute" })
export class DistributeAction extends BenchUpKeyAction<DistributeSettings> {
	constructor() {
		super("distribute");
	}

	override async onWillAppear(ev: WillAppearEvent<DistributeSettings>): Promise<void> {
		const resolved = resolveSettings(ev.payload.settings ?? {});
		streamDeck.logger.debug(`BenchUp space: key appeared (${ev.action.id}) axis=${resolved.axis} mode=${resolved.mode} ends=${resolved.ends}`);
		if (ev.action.isKey()) {
			await paintKey(ev.action, defaultBadge(ev.payload.settings ?? {}));
		}
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<DistributeSettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		const resolved = resolveSettings(settings);
		streamDeck.logger.debug(`BenchUp space: settings changed (${ev.action.id}) axis=${resolved.axis} mode=${resolved.mode} ends=${resolved.ends}`);
		if (ev.action.isKey()) {
			await paintKey(ev.action, defaultBadge(settings));
		}
	}

	protected async onShortPress(ev: KeyUpEvent<DistributeSettings>): Promise<void> {
		const settings = resolveSettings(ev.payload.settings ?? {});
		try {
			streamDeck.logger.debug(`BenchUp space: running axis=${settings.axis} mode=${settings.mode} ends=${settings.ends} from=${settings.fromMm ?? "auto"} to=${settings.toMm ?? "auto"}`);
			const { client } = await getBenchUp();
			const selection = await readSelectedObjects(client);
			streamDeck.logger.debug(`BenchUp space: selected ${selection.objects.length} object(s)`);
			if (selection.objects.length < 2) {
				throw new BenchUpError("Select at least two boards to distribute.", {
					hint: "Select the shelves or slats that should be spaced evenly.",
				});
			}

			let from = settings.fromMm;
			let to = settings.toMm;
			if (from === undefined || to === undefined) {
				const scene = await client.callTool<SceneResult>("get_scene", {
					fields: ["name", "bounds_mm", "size_mm", "parent"],
				});
				const computed = distributeBounds(selection.objects, scene.objects ?? [], settings.axis);
				if (!computed) {
					throw new BenchUpError("Could not find boards above and below the selection.", {
						hint: "Select the shelves inside their carcass, or set From and To in the action's properties.",
					});
				}
				from = from ?? computed.from;
				to = to ?? computed.to;
				streamDeck.logger.debug(`BenchUp space: bounds ${computed.from}..${computed.to} mm along ${settings.axis}`);
			}
			if (to <= from) {
				throw new BenchUpError("The distribution range is empty.", {
					hint: "Check the From/To values or the boards surrounding the selection.",
				});
			}

			const ordered = selection.objects
				.filter((object) => boundsOf(object) !== undefined)
				.sort((left, right) => centerAlong(boundsOf(left)!, settings.axis) - centerAlong(boundsOf(right)!, settings.axis));
			const ids = ordered.map((object) => object.id);
			if (ids.length < 2) {
				throw new BenchUpError("The selected boards have no extent along that axis.", {
					hint: "Check that the boards lie inside the same axis and have a size.",
				});
			}

			const result = await client.callTool<DistributeResult>("distribute", {
				ids,
				axis: settings.axis,
				from_mm: from,
				to_mm: to,
				mode: settings.mode,
				ends: settings.ends,
			});
			const gap = typeof result.gap_mm === "number" ? `${formatMm(result.gap_mm)} mm` : settings.axis.toUpperCase();
			await paintSuccess(ev.action, {
				top: "Space",
				main: gap,
				sub: `${settings.axis.toUpperCase()} · ${ids.length} boards`,
				accent: COLORS.ok,
			});
			streamDeck.logger.info(
				`BenchUp distribute: axis=${settings.axis} n=${ids.length} from=${from} to=${to} gap=${result.gap_mm ?? "?"}`,
			);
		} catch (error) {
			await paintFailure(ev.action, "Space", error);
		}
	}
}
