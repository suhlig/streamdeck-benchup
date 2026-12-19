import streamDeck, { action, SingletonAction, type KeyDownEvent, type WillAppearEvent } from "@elgato/streamdeck";

import type { CheckModelResult } from "../benchup/types.js";
import { describeError, shortError } from "../benchup/errors.js";
import { badgeImage } from "../render/badge.js";
import { getBenchUp } from "../settings.js";

@action({ UUID: "it.uhlig.benchup.check-model" })
export class CheckModelAction extends SingletonAction {
	override async onWillAppear(ev: WillAppearEvent): Promise<void> {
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

	override async onKeyDown(ev: KeyDownEvent): Promise<void> {
		try {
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
			streamDeck.logger.error(`BenchUp check_model failed: ${describeError(error)}`);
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
