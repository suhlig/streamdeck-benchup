import streamDeck, { action, SingletonAction, type KeyDownEvent, type WillAppearEvent } from "@elgato/streamdeck";

import { getBenchUp } from "../settings.js";
import { failAction } from "./helpers.js";

@action({ UUID: "it.uhlig.benchup.undo" })
export class UndoAction extends SingletonAction {
	override onWillAppear(ev: WillAppearEvent): void {
		if (ev.action.isKey()) {
			void ev.action.setTitle("Undo").catch(() => undefined);
		}
	}

	override async onKeyDown(ev: KeyDownEvent): Promise<void> {
		try {
			const { client } = await getBenchUp();
			const result = await client.undo(false);
			streamDeck.logger.info(`BenchUp: undone ${result.undone ?? "last change"}`);
			await ev.action.showOk();
		} catch (error) {
			await failAction(ev.action, "Undo", error);
		}
	}
}
