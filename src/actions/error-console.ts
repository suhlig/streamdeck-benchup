import streamDeck, { action, type KeyUpEvent, type WillAppearEvent, type WillDisappearEvent } from "@elgato/streamdeck";

import { errorConsoleUrl } from "../error-console.js";
import { getErrors, subscribeErrors } from "../last-error.js";
import { BenchUpKeyAction } from "./base.js";
import { COLORS, paintFailure, paintKey, type KeyLike } from "./ui.js";

function badge() {
	const count = getErrors().length;
	if (count === 0) {
		return { top: "Errors", main: "LOG", sub: "no errors", accent: COLORS.action };
	}
	return {
		top: "Errors",
		main: String(count),
		sub: count === 1 ? "error" : "errors",
		accent: COLORS.error,
	};
}

@action({ UUID: "it.uhlig.benchup.error-console" })
export class ErrorConsoleAction extends BenchUpKeyAction {
	private readonly visible = new Map<string, KeyLike>();

	constructor() {
		super("error-console");
		subscribeErrors(() => {
			void this.repaintAll();
		});
	}

	override async onWillAppear(ev: WillAppearEvent): Promise<void> {
		if (!ev.action.isKey()) {
			return;
		}
		streamDeck.logger.debug(`BenchUp error-console: key appeared (${ev.action.id})`);
		this.visible.set(ev.action.id, ev.action);
		await paintKey(ev.action, badge());
	}

	override onWillDisappear(ev: WillDisappearEvent): void {
		super.onWillDisappear(ev);
		streamDeck.logger.debug(`BenchUp error-console: key disappeared (${ev.action.id})`);
		this.visible.delete(ev.action.id);
	}

	private async repaintAll(): Promise<void> {
		for (const key of this.visible.values()) {
			await paintKey(key, badge());
		}
	}

	protected async onShortPress(ev: KeyUpEvent): Promise<void> {
		try {
			streamDeck.logger.debug("BenchUp error-console: opening console");
			const url = await errorConsoleUrl();
			await streamDeck.system.openUrl(url);
			await ev.action.showOk().catch(() => undefined);
			streamDeck.logger.info(`BenchUp error console opened: ${url}`);
		} catch (error) {
			await paintFailure(ev.action, "Console", error);
		}
	}
}
