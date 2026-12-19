import streamDeck, {
	SingletonAction,
	type KeyDownEvent,
	type KeyUpEvent,
	type WillDisappearEvent,
} from "@elgato/streamdeck";
import type { JsonObject } from "@elgato/utils";

import { actionDocsUrl } from "../settings.js";

export const LONG_PRESS_MS = 500;

export function classifyPress(heldMs: number): "short" | "long" {
	return heldMs >= LONG_PRESS_MS ? "long" : "short";
}

export async function openActionDocs(anchor: string): Promise<void> {
	try {
		const url = await actionDocsUrl(anchor);
		await streamDeck.system.openUrl(url);
	} catch (error) {
		streamDeck.logger.warn(`BenchUp: could not open action documentation: ${String(error)}`);
	}
}

/**
 * Base for key actions that support a long press to open the action documentation.
 *
 * Stream Deck has no native long-press event for keys; it delivers keyDown and keyUp.
 * The press duration is measured between the two, and the action runs on release so a
 * long press can open the docs instead of executing the action.
 */
export abstract class BenchUpKeyAction<TSettings extends JsonObject = JsonObject> extends SingletonAction<TSettings> {
	private readonly pressStartedAt = new Map<string, number>();

	protected constructor(private readonly docAnchor: string) {
		super();
	}

	override onKeyDown(ev: KeyDownEvent<TSettings>): void {
		this.pressStartedAt.set(ev.action.id, Date.now());
	}

	override async onKeyUp(ev: KeyUpEvent<TSettings>): Promise<void> {
		const startedAt = this.pressStartedAt.get(ev.action.id);
		this.pressStartedAt.delete(ev.action.id);
		const heldMs = startedAt === undefined ? 0 : Date.now() - startedAt;
		if (classifyPress(heldMs) === "long") {
			await openActionDocs(this.docAnchor);
			return;
		}
		await this.onShortPress(ev);
	}

	override onWillDisappear(ev: WillDisappearEvent<TSettings>): void {
		this.pressStartedAt.delete(ev.action.id);
	}

	protected abstract onShortPress(ev: KeyUpEvent<TSettings>): Promise<void>;
}
