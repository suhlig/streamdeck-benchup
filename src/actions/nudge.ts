import streamDeck, { action, type DidReceiveSettingsEvent, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import { BenchUpError } from "../benchup/errors.js";
import { axisIndex, readSelectedObjects } from "../benchup/selection.js";
import type { MoveResult, Vec3 } from "../benchup/types.js";
import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { nudgeLabel, nudgeValues, type NudgeSettings } from "./nudge-preset.js";
import { COLORS, paintFailure, paintKey, paintSuccess } from "./ui.js";

function badge(settings: NudgeSettings) {
	const { axis, delta } = nudgeValues(settings);
	return { top: "Nudge", main: nudgeLabel(axis, delta), sub: "mm", accent: COLORS.action };
}

@action({ UUID: "it.uhlig.benchup.nudge" })
export class NudgeAction extends BenchUpKeyAction<NudgeSettings> {
	constructor() {
		super("nudge");
	}

	override async onWillAppear(ev: WillAppearEvent<NudgeSettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		const { axis, delta } = nudgeValues(settings);
		streamDeck.logger.debug(`BenchUp nudge: key appeared (${ev.action.id}) ${nudgeLabel(axis, delta)}`);
		if (ev.action.isKey()) {
			await paintKey(ev.action, badge(settings));
		}
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<NudgeSettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		const { axis, delta } = nudgeValues(settings);
		streamDeck.logger.debug(`BenchUp nudge: settings changed (${ev.action.id}) ${nudgeLabel(axis, delta)}`);
		if (ev.action.isKey()) {
			await paintKey(ev.action, badge(settings));
		}
	}

	protected async onShortPress(ev: KeyUpEvent<NudgeSettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		const { axis, delta } = nudgeValues(settings);
		const label = nudgeLabel(axis, delta);
		try {
			streamDeck.logger.debug(`BenchUp nudge: running ${label}`);
			if (delta === 0) {
				throw new BenchUpError("The nudge distance is zero.", { hint: "Set a non-zero distance in the action's properties." });
			}
			const { client } = await getBenchUp();
			const selection = await readSelectedObjects(client);
			const ids = selection.objects.map((object) => object.id);
			streamDeck.logger.debug(`BenchUp nudge: selected ${ids.length} object(s)`);
			if (ids.length === 0) {
				throw new BenchUpError("Select at least one board to move.", {
					hint: "Select the boards you want to nudge, then press the key.",
				});
			}

			const deltaVector: Vec3 = [0, 0, 0];
			deltaVector[axisIndex(axis)] = delta;
			await client.callTool<MoveResult>("move", { ids, delta_mm: deltaVector });
			await paintSuccess(ev.action, { top: "Nudge", main: label, sub: "moved", accent: COLORS.ok });
			streamDeck.logger.info(`BenchUp nudge: ${ids.join(", ")} by [${deltaVector.join(", ")}]`);
		} catch (error) {
			await paintFailure(ev.action, "Nudge", error);
		}
	}
}
