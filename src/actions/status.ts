import streamDeck, { action, type KeyUpEvent, type WillAppearEvent, type WillDisappearEvent } from "@elgato/streamdeck";

import { describeError, shortError } from "../benchup/errors.js";
import { badgeImage } from "../render/badge.js";
import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { truncate } from "./helpers.js";

type StatusKey = {
	setImage(image?: string): Promise<void>;
	showOk(): Promise<void>;
	showAlert(): Promise<void>;
};

@action({ UUID: "it.uhlig.benchup.status" })
export class BridgeStatusAction extends BenchUpKeyAction {
	private readonly visible = new Set<string>();
	private timer: NodeJS.Timeout | undefined;
	private refreshing = false;

	constructor() {
		super("bridge-status");
	}

	override async onWillAppear(ev: WillAppearEvent): Promise<void> {
		this.visible.add(ev.action.id);
		this.ensureTimer();
		if (ev.action.isKey()) {
			await this.refresh(ev.action, false);
		}
	}

	override onWillDisappear(ev: WillDisappearEvent): void {
		super.onWillDisappear(ev);
		this.visible.delete(ev.action.id);
		if (this.visible.size === 0 && this.timer) {
			clearInterval(this.timer);
			this.timer = undefined;
		}
	}

	protected async onShortPress(ev: KeyUpEvent): Promise<void> {
		await this.refresh(ev.action, true);
	}

	private ensureTimer(): void {
		if (this.timer) {
			return;
		}
		this.timer = setInterval(() => {
			void this.refreshAll();
		}, 10_000);
		this.timer.unref?.();
	}

	private async refreshAll(): Promise<void> {
		if (this.refreshing) {
			return;
		}
		this.refreshing = true;
		try {
			for (const action of this.actions) {
				if (action.isKey() && this.visible.has(action.id)) {
					await this.refresh(action, false);
				}
			}
		} finally {
			this.refreshing = false;
		}
	}

	private async refresh(action: StatusKey, alertOnError: boolean): Promise<boolean> {
		try {
			const { client, config } = await getBenchUp();
			const project = await client.getProjectInfo();
			const name = project.name ?? "BenchUp";
			await action.setImage(
				badgeImage({
					top: "BenchUp",
					main: config.mode === "live" ? "LIVE" : "FILE",
					sub: truncate(name, 18),
					accent: "#22c55e",
				}),
			);
			if (alertOnError) {
				await action.showOk().catch(() => undefined);
			}
			return true;
		} catch (error) {
			streamDeck.logger.warn(`BenchUp status: ${describeError(error)}`);
			await action
				.setImage(
					badgeImage({
						top: "BenchUp",
						main: "OFFLINE",
						sub: shortError(error, 22),
						accent: "#ef4444",
					}),
				)
				.catch(() => undefined);
			if (alertOnError) {
				await action.showAlert().catch(() => undefined);
			}
			return false;
		}
	}
}
