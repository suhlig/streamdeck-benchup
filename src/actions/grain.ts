import streamDeck, { action, type DidReceiveSettingsEvent, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import { BenchUpError } from "../benchup/errors.js";
import { readSelectedObjects, type Axis } from "../benchup/selection.js";
import type { SetGrainResult } from "../benchup/types.js";
import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { nextAxis } from "./grain-axis.js";
import { axisValue } from "./settings.js";
import { COLORS, paintFailure, paintKey, paintSuccess } from "./ui.js";

type GrainSettings = {
	axis?: string;
};

function axisOf(settings: GrainSettings = {}): Axis {
	return axisValue(settings.axis, "x");
}

function badge(settings: GrainSettings) {
	const axis = axisOf(settings);
	return { top: "Grain", main: axis.toUpperCase(), sub: "along axis", accent: COLORS.action };
}

@action({ UUID: "it.uhlig.benchup.grain" })
export class GrainAction extends BenchUpKeyAction<GrainSettings> {
	constructor() {
		super("grain");
	}

	override async onWillAppear(ev: WillAppearEvent<GrainSettings>): Promise<void> {
		if (ev.action.isKey()) {
			await paintKey(ev.action, badge(ev.payload.settings ?? {}));
		}
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<GrainSettings>): Promise<void> {
		if (ev.action.isKey()) {
			await paintKey(ev.action, badge(ev.payload.settings ?? {}));
		}
	}

	protected override async onDoublePress(ev: KeyUpEvent<GrainSettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		const axis = nextAxis(axisOf(settings));
		try {
			await ev.action.setSettings({ ...settings, axis });
			await paintKey(ev.action, badge({ ...settings, axis }));
			streamDeck.logger.info(`BenchUp grain key cycled to ${axis}`);
		} catch (error) {
			await paintFailure(ev.action, "Grain", error);
		}
	}

	protected async onShortPress(ev: KeyUpEvent<GrainSettings>): Promise<void> {
		const axis = axisOf(ev.payload.settings ?? {});
		try {
			const { client } = await getBenchUp();
			const selection = await readSelectedObjects(client);
			const ids = selection.objects.map((object) => object.id);
			if (ids.length === 0) {
				throw new BenchUpError("Select at least one board to set its grain.", {
					hint: "Select the boards, then press the grain key.",
				});
			}
			await client.callTool<SetGrainResult>("set_grain", { ids, axis });
			await paintSuccess(ev.action, { top: "Grain", main: axis.toUpperCase(), sub: "grain set", accent: COLORS.ok });
			streamDeck.logger.info(`BenchUp set grain ${axis}: ${ids.join(", ")}`);
		} catch (error) {
			await paintFailure(ev.action, "Grain", error);
		}
	}
}
