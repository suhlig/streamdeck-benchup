import streamDeck, { action, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import type { CheckModelResult } from "../benchup/types.js";
import { describeError, shortError } from "../benchup/errors.js";
import { reportPluginError } from "../plugin-errors.js";
import { badgeImage } from "../render/badge.js";
import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";

@action({ UUID: "it.uhlig.benchup.check-model" })
export class CheckModelAction extends BenchUpKeyAction {
	constructor() {
		super("check-model");
	}

	override async onWillAppear(ev: WillAppearEvent): Promise<void> {
		streamDeck.logger.debug(`BenchUp check-model: key appeared (${ev.action.id})`);
		if (!ev.action.isKey()) {
			return;
		}
		await ev.action
			.setImage(
				badgeImage({
					top: "BenchUp",
					main: "…",
					sub: "press to check",
					accent: "#9ca3af",
				}),
			)
			.catch(() => undefined);
	}

	protected async onShortPress(ev: KeyUpEvent): Promise<void> {
		try {
			streamDeck.logger.debug("BenchUp check-model: running");
			const { client } = await getBenchUp();
			const result = await client.callTool<CheckModelResult>("check_model", {});
			const errors = result.errors ?? 0;
			const warnings = result.warnings ?? 0;
			const boards = result.boards ?? 0;
			const passed = result.passed !== false && errors === 0 && warnings === 0;

			const badge = passed
				? { top: "Check", main: "OK", sub: `${boards} boards`, accent: "#22c55e" }
				: errors > 0
					? { top: "Check", main: `${errors} ERR`, sub: warnings > 0 ? `${warnings} warn` : `${boards} boards`, accent: "#ef4444" }
					: { top: "Check", main: `${warnings} WARN`, sub: `${boards} boards`, accent: "#f59e0b" };

			await ev.action.setImage(badgeImage(badge));
			if (passed) {
				await ev.action.showOk();
			} else {
				await ev.action.showAlert();
			}
			streamDeck.logger.info(`BenchUp check_model: passed=${result.passed ?? false} errors=${errors} warnings=${warnings} boards=${boards}`);
		} catch (error) {
			reportPluginError("Check Model", error, `BenchUp check_model failed: ${describeError(error)}`);
			await ev.action
				.setImage(
					badgeImage({
						top: "Check",
						main: "ERR",
						sub: shortError(error, 20),
						accent: "#ef4444",
					}),
				)
				.catch(() => undefined);
			await ev.action.showAlert().catch(() => undefined);
		}
	}
}
