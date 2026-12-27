import streamDeck, { action, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import type { EstimateResult } from "../benchup/types.js";
import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { failAction } from "./helpers.js";

function formatHours(hours: number): string {
	if (hours <= 0) {
		return "0 h";
	}
	if (hours < 1) {
		return `${Math.max(1, Math.round(hours * 60))} min`;
	}
	if (hours < 10) {
		return `${hours.toFixed(1)} h`;
	}
	return `${Math.round(hours)} h`;
}

@action({ UUID: "it.uhlig.benchup.estimate" })
export class EstimateAction extends BenchUpKeyAction {
	constructor() {
		super("estimate");
	}

	override onWillAppear(ev: WillAppearEvent): void {
		streamDeck.logger.debug(`BenchUp estimate: key appeared (${ev.action.id})`);
		if (ev.action.isKey()) {
			void ev.action.setTitle("Estimate").catch(() => undefined);
		}
	}

	protected async onShortPress(ev: KeyUpEvent): Promise<void> {
		try {
			streamDeck.logger.debug("BenchUp estimate: running");
			const { client } = await getBenchUp();
			const result = await client.callTool<EstimateResult>("get_estimate", {});
			const boards = result.boards ?? (result.wood ?? []).reduce((total, material) => total + (material.pieces ?? 0), 0);
			const workHours = typeof result.total?.work_hours === "number" ? result.total.work_hours : (result.total?.work_minutes ?? 0) / 60;
			const elapsedHours = typeof result.total?.elapsed_hours === "number" ? result.total.elapsed_hours : workHours;
			const hours = Math.max(0, elapsedHours, workHours);
			const duration = hours > 0 ? formatHours(hours) : result.hint?.toLowerCase().includes("finish") ? "no finish" : "0 h";
			await ev.action.setTitle(`Estimate\n${boards} boards\n${duration}`);
			await ev.action.showOk();
			streamDeck.logger.info(`BenchUp estimate: ${boards} boards, work=${formatHours(workHours)}, elapsed=${formatHours(hours)}`);
		} catch (error) {
			await failAction(ev.action, "Estimate", error);
		}
	}
}
