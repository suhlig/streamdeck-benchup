import streamDeck, { action, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { failAction } from "./helpers.js";

@action({ UUID: "it.uhlig.benchup.undo" })
export class UndoAction extends BenchUpKeyAction {
	constructor() {
		super("undo");
	}

	override onWillAppear(ev: WillAppearEvent): void {
		streamDeck.logger.debug(`BenchUp undo: key appeared (${ev.action.id})`);
		if (ev.action.isKey()) {
			void ev.action.setTitle("Undo").catch(() => undefined);
		}
	}

	protected async onShortPress(ev: KeyUpEvent): Promise<void> {
		try {
			streamDeck.logger.debug("BenchUp undo: running");
			const { client } = await getBenchUp();
			const result = await client.undo(false);
			streamDeck.logger.info(`BenchUp: undone ${result.undone ?? "last change"}`);
			await ev.action.showOk();
		} catch (error) {
			await failAction(ev.action, "Undo", error);
		}
	}
}
