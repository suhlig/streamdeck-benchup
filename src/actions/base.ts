import streamDeck, {
	SingletonAction,
	type KeyDownEvent,
	type KeyUpEvent,
	type WillDisappearEvent,
} from "@elgato/streamdeck";
import type { JsonObject } from "@elgato/utils";

import { actionDocsUrl } from "../settings.js";

export const LONG_PRESS_MS = 500;

export async function openActionDocs(anchor: string): Promise<void> {
	try {
		const url = await actionDocsUrl(anchor);
		streamDeck.logger.debug(`BenchUp: opening action documentation ${anchor}: ${url}`);
		await streamDeck.system.openUrl(url);
	} catch (error) {
		streamDeck.logger.warn(`BenchUp: could not open action documentation: ${String(error)}`);
	}
}

/**
 * Base for key actions that support a long press to open the action documentation.
 *
 * Stream Deck has no native long-press event for keys; it delivers keyDown and keyUp.
 * A key-down starts a timer. When the timer reaches the threshold while the key is still
 * held, the documentation opens immediately and the eventual key-up does nothing. If the
 * key is released before the threshold, the timer is cancelled and the short press runs.
 */
export abstract class BenchUpKeyAction<TSettings extends JsonObject = JsonObject> extends SingletonAction<TSettings> {
	private readonly pressedKeys = new Set<string>();
	private readonly longPressTimers = new Map<string, ReturnType<typeof setTimeout>>();
	private readonly longPressFired = new Set<string>();

	protected constructor(
		private readonly docAnchor: string,
		private readonly openDocs: (anchor: string) => Promise<void> = openActionDocs,
	) {
		super();
	}

	override onKeyDown(ev: KeyDownEvent<TSettings>): void {
		const id = ev.action.id;
		if (this.pressedKeys.has(id)) {
			return;
		}
		this.pressedKeys.add(id);
		streamDeck.logger.debug(`BenchUp ${this.docAnchor}: key down (${id})`);
		const timer = setTimeout(() => {
			this.longPressTimers.delete(id);
			this.longPressFired.add(id);
			streamDeck.logger.debug(`BenchUp ${this.docAnchor}: long press (${id})`);
			void this.openDocs(this.docAnchor).catch((error) => {
				streamDeck.logger.warn(`BenchUp: could not open action documentation: ${String(error)}`);
			});
		}, LONG_PRESS_MS);
		timer.unref?.();
		this.longPressTimers.set(id, timer);
	}

	override async onKeyUp(ev: KeyUpEvent<TSettings>): Promise<void> {
		const id = ev.action.id;
		this.pressedKeys.delete(id);
		const timer = this.longPressTimers.get(id);
		if (timer !== undefined) {
			clearTimeout(timer);
			this.longPressTimers.delete(id);
		}
		if (this.longPressFired.delete(id)) {
			streamDeck.logger.debug(`BenchUp ${this.docAnchor}: long press released (${id})`);
			return;
		}
		streamDeck.logger.debug(`BenchUp ${this.docAnchor}: short press (${id})`);
		await this.onShortPress(ev);
	}

	override onWillDisappear(ev: WillDisappearEvent<TSettings>): void {
		const id = ev.action.id;
		if (this.pressedKeys.delete(id) || this.longPressFired.delete(id) || this.longPressTimers.has(id)) {
			streamDeck.logger.debug(`BenchUp ${this.docAnchor}: key disappeared (${id})`);
		}
		const timer = this.longPressTimers.get(id);
		if (timer !== undefined) {
			clearTimeout(timer);
			this.longPressTimers.delete(id);
		}
	}

	protected abstract onShortPress(ev: KeyUpEvent<TSettings>): Promise<void>;
}
