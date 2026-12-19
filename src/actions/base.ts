import streamDeck, {
	SingletonAction,
	type KeyDownEvent,
	type KeyUpEvent,
	type WillDisappearEvent,
} from "@elgato/streamdeck";
import type { JsonObject } from "@elgato/utils";

import { actionDocsUrl } from "../settings.js";

export const LONG_PRESS_MS = 500;
export const DOUBLE_CLICK_MS = 300;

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
	private readonly pendingShortPresses = new Map<string, ReturnType<typeof setTimeout>>();
	private readonly doublePressPending = new Set<string>();

	protected constructor(private readonly docAnchor: string) {
		super();
	}

	override onKeyDown(ev: KeyDownEvent<TSettings>): void {
		const id = ev.action.id;
		if (this.pressStartedAt.has(id)) {
			return;
		}
		const pending = this.pendingShortPresses.get(id);
		if (pending !== undefined) {
			clearTimeout(pending);
			this.pendingShortPresses.delete(id);
			this.doublePressPending.add(id);
		}
		this.pressStartedAt.set(id, Date.now());
	}

	override async onKeyUp(ev: KeyUpEvent<TSettings>): Promise<void> {
		const id = ev.action.id;
		const startedAt = this.pressStartedAt.get(id);
		this.pressStartedAt.delete(id);
		const heldMs = startedAt === undefined ? 0 : Date.now() - startedAt;
		const isDoublePress = this.doublePressPending.delete(id);
		if (classifyPress(heldMs) === "long") {
			await openActionDocs(this.docAnchor);
			return;
		}
		if (isDoublePress) {
			await this.onDoublePress?.(ev);
			return;
		}
		if (this.onDoublePress !== undefined) {
			const timer = setTimeout(() => {
				this.pendingShortPresses.delete(id);
				void this.onShortPress(ev).catch((error) => {
					streamDeck.logger.error(`BenchUp short press failed: ${String(error)}`);
				});
			}, DOUBLE_CLICK_MS);
			this.pendingShortPresses.set(id, timer);
			return;
		}
		await this.onShortPress(ev);
	}

	override onWillDisappear(ev: WillDisappearEvent<TSettings>): void {
		const id = ev.action.id;
		this.pressStartedAt.delete(id);
		this.doublePressPending.delete(id);
		const pending = this.pendingShortPresses.get(id);
		if (pending !== undefined) {
			clearTimeout(pending);
			this.pendingShortPresses.delete(id);
		}
	}

	protected abstract onShortPress(ev: KeyUpEvent<TSettings>): Promise<void>;

	protected onDoublePress?(ev: KeyUpEvent<TSettings>): Promise<void>;
}
