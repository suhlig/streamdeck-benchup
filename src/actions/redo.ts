import streamDeck, { action, SingletonAction, type KeyDownEvent, type WillAppearEvent } from "@elgato/streamdeck";

import { getBenchUp } from "../settings.js";
import { failAction } from "./helpers.js";

@action({ UUID: "it.uhlig.benchup.redo" })
export class RedoAction extends SingletonAction {
	override onWillAppear(ev: WillAppearEvent): void {
		if (ev.action.isKey()) {
			void ev.action.setTitle("Redo").catch(() => undefined);
		}
	}

	override async onKeyDown(ev: KeyDownEvent): Promise<void> {
		try {
			const { client } = await getBenchUp();
			const result = await client.undo(true);
			streamDeck.logger.info(`BenchUp: redone ${result.redone ?? "last change"}`);
			await ev.action.showOk();
		} catch (error) {
			await failAction(ev.action, "Redo", error);
		}
	}
}
