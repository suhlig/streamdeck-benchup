import streamDeck, { action, type DidReceiveSettingsEvent, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import { BenchUpError } from "../benchup/errors.js";
import type { ViewportResult } from "../benchup/types.js";
import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { COLORS, paintFailure, paintKey, paintSuccess } from "./ui.js";
import { viewportMode, viewportSpec, type ViewportSettings } from "./viewport-mode.js";

function badge(settings: ViewportSettings) {
	const spec = viewportSpec(viewportMode(settings));
	return { top: "View", main: spec.main, sub: spec.sub, accent: COLORS.action };
}

@action({ UUID: "it.uhlig.benchup.viewport" })
export class ViewportAction extends BenchUpKeyAction<ViewportSettings> {
	constructor() {
		super("viewport");
	}

	override async onWillAppear(ev: WillAppearEvent<ViewportSettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		streamDeck.logger.debug(`BenchUp viewport: key appeared (${ev.action.id}) mode=${viewportMode(settings)}`);
		if (ev.action.isKey()) {
			await paintKey(ev.action, badge(settings));
		}
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<ViewportSettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		streamDeck.logger.debug(`BenchUp viewport: settings changed (${ev.action.id}) mode=${viewportMode(settings)}`);
		if (ev.action.isKey()) {
			await paintKey(ev.action, badge(settings));
		}
	}

	protected async onShortPress(ev: KeyUpEvent<ViewportSettings>): Promise<void> {
		const mode = viewportMode(ev.payload.settings ?? {});
		const spec = viewportSpec(mode);
		try {
			streamDeck.logger.debug(`BenchUp viewport: running ${spec.tool} (${mode})`);
			const { client, config } = await getBenchUp();
			if (config.mode !== "live") {
				throw new BenchUpError("View framing needs Live mode.", {
					hint: "Switch Connection mode to Live and open the project in BenchUp.",
				});
			}

			const result = await client.callTool<ViewportResult>(spec.tool, {});
			if (result.framed === false) {
				await paintKey(ev.action, {
					top: "View",
					main: "No sel.",
					sub: result.reason === "no_selection_bounds" ? "nothing to frame" : "not framed",
					accent: COLORS.warn,
				});
				await ev.action.showAlert().catch(() => undefined);
				streamDeck.logger.info(`BenchUp ${spec.tool}: framed=false reason=${result.reason ?? "unknown"}`);
				return;
			}

			await paintSuccess(ev.action, {
				top: "View",
				main: spec.main,
				sub: spec.sub,
				accent: COLORS.ok,
			});
			streamDeck.logger.info(`BenchUp ${spec.tool}: framed`);
		} catch (error) {
			await paintFailure(ev.action, "View", error);
		}
	}
}
