import streamDeck, { action, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import { BenchUpError } from "../benchup/errors.js";
import { readSelectedObjects, type Axis } from "../benchup/selection.js";
import type { SetGrainResult } from "../benchup/types.js";
import { getBenchUp, readStoredSettings } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { chooseGrainAxis, selectionKey } from "./grain-axis.js";
import { axisValue } from "./settings.js";
import { COLORS, paintFailure, paintKey, paintSuccess } from "./ui.js";

type GrainSettings = Record<string, never>;

function badge(axis: Axis, sub = "along axis") {
	return { top: "Grain", main: axis.toUpperCase(), sub, accent: COLORS.action };
}

@action({ UUID: "it.uhlig.benchup.grain" })
export class GrainAction extends BenchUpKeyAction<GrainSettings> {
	private lastSelection: number[] | undefined;
	private rememberedProject: string | undefined;
	private rememberedAxis: Axis | undefined;
	private pressChain: Promise<void> = Promise.resolve();

	constructor() {
		super("grain");
	}

	override async onWillAppear(ev: WillAppearEvent<GrainSettings>): Promise<void> {
		if (ev.action.isKey()) {
			const stored = await readStoredSettings();
			const axis = this.rememberedAxis ?? axisValue(stored.grainAxis, "x");
			streamDeck.logger.debug(`BenchUp grain: key appeared (${ev.action.id}) axis=${axis}`);
			await paintKey(ev.action, badge(axis));
		}
	}

	protected onShortPress(ev: KeyUpEvent<GrainSettings>): Promise<void> {
		const task = this.pressChain.then(() => this.applyGrain(ev));
		this.pressChain = task.catch(() => undefined);
		return task;
	}

	private async applyGrain(ev: KeyUpEvent<GrainSettings>): Promise<void> {
		try {
			streamDeck.logger.debug("BenchUp grain: running");
			const { client, config, stored } = await getBenchUp();
			const selection = await readSelectedObjects(client);
			const ids = selection.objects.map((object) => object.id);
			streamDeck.logger.debug(`BenchUp grain: selected ${ids.length} object(s)`);
			if (ids.length === 0) {
				throw new BenchUpError("Select at least one board to set its grain.", {
					hint: "Select the boards, then press the grain key.",
				});
			}
			const project = selection.project ?? config.projectPath ?? "";
			const key = selectionKey(ids);
			const memory =
				this.rememberedProject !== undefined
					? { project: this.rememberedProject, axis: this.rememberedAxis }
					: { project: stored.grainProject, axis: stored.grainAxis };
			const axis = chooseGrainAxis(memory, { project, lastSelection: this.lastSelection, selection: key });
			streamDeck.logger.debug(`BenchUp grain: applying ${axis} to ${key.join(", ")}`);
			await client.callTool<SetGrainResult>("set_grain", { ids: key, axis });
			this.lastSelection = key;
			this.rememberedProject = project;
			this.rememberedAxis = axis;
			try {
				await streamDeck.settings.setGlobalSettings({ ...stored, grainProject: project, grainAxis: axis });
			} catch (error) {
				streamDeck.logger.warn(`BenchUp grain: could not save the remembered axis: ${String(error)}`);
			}
			await paintSuccess(ev.action, { ...badge(axis, "grain set"), accent: COLORS.ok });
			streamDeck.logger.info(`BenchUp set grain ${axis}: ${key.join(", ")}`);
		} catch (error) {
			await paintFailure(ev.action, "Grain", error);
		}
	}
}
