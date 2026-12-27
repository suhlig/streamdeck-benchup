import streamDeck, { action, type DidReceiveSettingsEvent, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import { BenchUpError } from "../benchup/errors.js";
import { readSelectedObjects } from "../benchup/selection.js";
import type { CreateCopyResult } from "../benchup/types.js";
import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { copyLabel, copyOffset, type CopySettings } from "./copy-offset.js";
import { COLORS, paintFailure, paintKey, paintSuccess } from "./ui.js";

function badge(settings: CopySettings) {
	const label = copyLabel(copyOffset(settings));
	return { top: "Copy", main: label.main, sub: label.sub, accent: COLORS.action };
}

@action({ UUID: "it.uhlig.benchup.copy" })
export class CopyAction extends BenchUpKeyAction<CopySettings> {
	constructor() {
		super("copy");
	}

	override async onWillAppear(ev: WillAppearEvent<CopySettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		streamDeck.logger.debug(`BenchUp copy: key appeared (${ev.action.id}) offset=${copyOffset(settings).join("/")}`);
		if (ev.action.isKey()) {
			await paintKey(ev.action, badge(settings));
		}
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<CopySettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		streamDeck.logger.debug(`BenchUp copy: settings changed (${ev.action.id}) offset=${copyOffset(settings).join("/")}`);
		if (ev.action.isKey()) {
			await paintKey(ev.action, badge(settings));
		}
	}

	protected async onShortPress(ev: KeyUpEvent<CopySettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		const offset = copyOffset(settings);
		const label = copyLabel(offset);
		try {
			streamDeck.logger.debug(`BenchUp copy: running offset=[${offset.join(", ")}]`);
			if (offset.every((value) => value === 0)) {
				throw new BenchUpError("The copy offset is zero.", { hint: "Set an X, Y or Z offset in the action's properties." });
			}
			const { client } = await getBenchUp();
			const selection = await readSelectedObjects(client);
			const ids = selection.objects.map((object) => object.id);
			streamDeck.logger.debug(`BenchUp copy: selected ${ids.length} object(s)`);
			if (ids.length === 0) {
				throw new BenchUpError("Select at least one board or group to copy.", {
					hint: "Select the board, group, or component instance you want to repeat.",
				});
			}

			const done = await client.batch(ids.map((id) => ({ tool: "create_copy", arguments: { id, offset_mm: offset } })));
			const created = (done.results ?? []).reduce((total, result) => total + ((result as CreateCopyResult).created?.length ?? 0), 0);
			await paintSuccess(ev.action, {
				top: "Copy",
				main: label.main,
				sub: created === 1 ? "1 copy" : `${created} copies`,
				accent: COLORS.ok,
			});
			streamDeck.logger.info(`BenchUp copy: ${ids.join(", ")} by [${offset.join(", ")}] created ${created}`);
		} catch (error) {
			await paintFailure(ev.action, "Copy", error);
		}
	}
}
