import streamDeck, { action, type DidReceiveSettingsEvent, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import { BenchUpError } from "../benchup/errors.js";
import { readSelectedObjects } from "../benchup/selection.js";
import type { BatchCall, ListStockMaterialsResult } from "../benchup/types.js";
import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { choiceValue, stringValue } from "./settings.js";
import { COLORS, paintFailure, paintKey, paintSuccess } from "./ui.js";
import { truncate } from "./helpers.js";

type MaterialSettings = {
	materialName?: string;
	grain?: string;
	tag?: string;
};

function badge(settings: MaterialSettings) {
	const name = stringValue(settings.materialName);
	const grain = choiceValue(settings.grain, ["keep", "x", "y", "z"] as const, "keep");
	const tag = stringValue(settings.tag);
	const main = name ? truncate(name, 8) : tag ? truncate(tag, 8) : grain !== "keep" ? `GRAIN ${grain.toUpperCase()}` : "SET";
	const sub = name && tag ? truncate(tag, 14) : grain !== "keep" ? `grain ${grain.toUpperCase()}` : "in properties";
	return { top: "Material", main, sub, accent: COLORS.action };
}

function looksLikeUuid(value: string): boolean {
	return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

@action({ UUID: "it.uhlig.benchup.material" })
export class MaterialAction extends BenchUpKeyAction<MaterialSettings> {
	constructor() {
		super("material");
	}

	override async onWillAppear(ev: WillAppearEvent<MaterialSettings>): Promise<void> {
		if (ev.action.isKey()) {
			await paintKey(ev.action, badge(ev.payload.settings ?? {}));
		}
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<MaterialSettings>): Promise<void> {
		if (ev.action.isKey()) {
			await paintKey(ev.action, badge(ev.payload.settings ?? {}));
		}
	}

	protected async onShortPress(ev: KeyUpEvent<MaterialSettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		const name = stringValue(settings.materialName);
		const grain = choiceValue(settings.grain, ["keep", "x", "y", "z"] as const, "keep");
		const tag = stringValue(settings.tag);
		try {
			const { client } = await getBenchUp();
			const selection = await readSelectedObjects(client);
			const ids = selection.objects.map((object) => object.id);
			if (ids.length === 0) {
				throw new BenchUpError("Select at least one board.", {
					hint: "Select the boards, then press the material key.",
				});
			}

			const calls: BatchCall[] = [];
			if (name) {
				let materialId: string | undefined;
				if (looksLikeUuid(name)) {
					materialId = name;
				} else {
					const listed = await client.callTool<ListStockMaterialsResult>("list_stock_materials", {});
					const materials = listed.materials ?? [];
					const match = materials.find((material) => (material.name ?? "").trim().toLowerCase() === name.toLowerCase());
					if (!match) {
						throw new BenchUpError(`No stock material named "${name}".`, {
							hint: materials.length > 0
								? `Available: ${materials.map((material) => material.name).filter(Boolean).join(", ")}.`
								: "Add a stock material in BenchUp, or enter its exact name in the action's properties.",
						});
					}
					materialId = match.id;
				}
				calls.push({ tool: "set_material", arguments: { ids, material_id: materialId } });
			}
			if (grain !== "keep") {
				calls.push({ tool: "set_grain", arguments: { ids, axis: grain } });
			}
			if (tag) {
				calls.push({ tool: "tag", arguments: { ids, tag } });
			}
			if (calls.length === 0) {
				throw new BenchUpError("Nothing is configured for this material key.", {
					hint: "Set a stock material name, grain, or tag in the action's properties.",
				});
			}

			await client.batch(calls);
			await paintSuccess(ev.action, { ...badge(settings), sub: calls.length === 1 ? "applied" : `${calls.length} applied`, accent: COLORS.ok });
			streamDeck.logger.info(`BenchUp material: ids=${ids.join(", ")} calls=${calls.map((call) => call.tool).join(",")}`);
		} catch (error) {
			await paintFailure(ev.action, "Material", error);
		}
	}
}
