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
	private offline = false;
	private lastError: string | undefined;

	constructor() {
		super("bridge-status");
	}

	override async onWillAppear(ev: WillAppearEvent): Promise<void> {
		streamDeck.logger.debug(`BenchUp status: key appeared (${ev.action.id})`);
		this.visible.add(ev.action.id);
		this.ensureTimer();
		if (ev.action.isKey()) {
			await this.refresh(ev.action, false);
		}
	}

	override onWillDisappear(ev: WillDisappearEvent): void {
		super.onWillDisappear(ev);
		streamDeck.logger.debug(`BenchUp status: key disappeared (${ev.action.id})`);
		this.visible.delete(ev.action.id);
		if (this.visible.size === 0 && this.timer) {
			clearInterval(this.timer);
			this.timer = undefined;
			streamDeck.logger.debug("BenchUp status: refresh timer stopped");
		}
	}

	protected async onShortPress(ev: KeyUpEvent): Promise<void> {
		await this.refresh(ev.action, true);
	}

	private ensureTimer(): void {
		if (this.timer) {
			return;
		}
		streamDeck.logger.debug("BenchUp status: refresh timer started");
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
			if (this.offline) {
				this.offline = false;
				this.lastError = undefined;
				streamDeck.logger.info(`BenchUp status: online (${config.mode}, ${name})`);
			} else {
				streamDeck.logger.debug(`BenchUp status: online (${config.mode}, ${name}, ${project.selectionCount} selected)`);
			}
			return true;
		} catch (error) {
			const message = describeError(error);
			this.offline = true;
			if (message !== this.lastError) {
				this.lastError = message;
				streamDeck.logger.warn(`BenchUp status: ${message}`);
			} else {
				streamDeck.logger.debug(`BenchUp status: ${message} (still offline)`);
			}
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
