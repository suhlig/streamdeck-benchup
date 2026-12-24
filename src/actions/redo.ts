import streamDeck, { action, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { failAction } from "./helpers.js";

@action({ UUID: "it.uhlig.benchup.redo" })
export class RedoAction extends BenchUpKeyAction {
	constructor() {
		super("redo");
	}

	override onWillAppear(ev: WillAppearEvent): void {
		streamDeck.logger.debug(`BenchUp redo: key appeared (${ev.action.id})`);
		if (ev.action.isKey()) {
			void ev.action.setTitle("Redo").catch(() => undefined);
		}
	}

	protected async onShortPress(ev: KeyUpEvent): Promise<void> {
		try {
			streamDeck.logger.debug("BenchUp redo: running");
			const { client } = await getBenchUp();
			const result = await client.undo(true);
			streamDeck.logger.info(`BenchUp: redone ${result.redone ?? "last change"}`);
			await ev.action.showOk();
		} catch (error) {
			await failAction(ev.action, "Redo", error);
		}
	}
}
