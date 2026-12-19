import streamDeck, { action, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import type { CutListResult } from "../benchup/types.js";
import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { failAction } from "./helpers.js";

@action({ UUID: "it.uhlig.benchup.cut-list" })
export class CutListAction extends BenchUpKeyAction {
	constructor() {
		super("cut-list");
	}

	override onWillAppear(ev: WillAppearEvent): void {
		if (ev.action.isKey()) {
			void ev.action.setTitle("Cut List").catch(() => undefined);
		}
	}

	protected async onShortPress(ev: KeyUpEvent): Promise<void> {
		try {
			const { client } = await getBenchUp();
			const result = await client.callTool<CutListResult>("get_cut_list", {});
			const pieces = (result.pieces ?? []).reduce((total, piece) => total + (typeof piece.quantity === "number" ? piece.quantity : 1), 0);
			const area = (result.materials ?? []).reduce((total, material) => total + (typeof material.area_m2 === "number" ? material.area_m2 : 0), 0);
			const summary = area > 0 ? `${pieces} pcs\n${area.toFixed(2)} m²` : `${pieces} pcs`;
			await ev.action.setTitle(`Cut List\n${summary}`);
			await ev.action.showOk();
			streamDeck.logger.info(`BenchUp cut list: ${pieces} pieces, ${area.toFixed(2)} m² across ${result.materials?.length ?? 0} material(s)`);
		} catch (error) {
			await failAction(ev.action, "Cut List", error);
		}
	}
}
