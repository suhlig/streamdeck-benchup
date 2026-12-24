import streamDeck, { action, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import { BenchUpError } from "../benchup/errors.js";
import { readSelectionIds } from "../benchup/selection.js";
import type { FlipJointResult, SceneResult } from "../benchup/types.js";
import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { COLORS, paintFailure, paintKey, paintSuccess } from "./ui.js";

const DEFAULT_BADGE = { top: "Joint", main: "A ⇄ B", sub: "flip roles", accent: COLORS.action };

@action({ UUID: "it.uhlig.benchup.flip-joint" })
export class FlipJointAction extends BenchUpKeyAction {
	constructor() {
		super("flip-joint");
	}

	override async onWillAppear(ev: WillAppearEvent): Promise<void> {
		streamDeck.logger.debug(`BenchUp flip-joint: key appeared (${ev.action.id})`);
		if (ev.action.isKey()) {
			await paintKey(ev.action, DEFAULT_BADGE);
		}
	}

	protected async onShortPress(ev: KeyUpEvent): Promise<void> {
		try {
			streamDeck.logger.debug("BenchUp flip-joint: running");
			const { client } = await getBenchUp();
			const selected = await readSelectionIds(client);
			streamDeck.logger.debug(`BenchUp flip-joint: selected [${selected.join(", ")}]`);
			if (selected.length === 0) {
				throw new BenchUpError("Select a joint or both boards it joins.", {
					hint: "Select the joint itself, or the two boards that meet.",
				});
			}

			const scene = await client.callTool<SceneResult>("get_scene", { sections: ["joints"] });
			const joints = scene.joints ?? [];
			const selectedSet = new Set(selected);

			let targets = joints.filter((joint) => selectedSet.has(joint.id)).map((joint) => joint.id);
			if (targets.length === 0) {
				targets = joints
					.filter((joint) => joint.a !== undefined && joint.b !== undefined && selectedSet.has(joint.a) && selectedSet.has(joint.b))
					.map((joint) => joint.id);
			}
			if (targets.length === 0) {
				throw new BenchUpError("No joint found for the selection.", {
					hint: "Select the joint itself, or both boards it connects.",
				});
			}

			streamDeck.logger.debug(`BenchUp flip-joint: targets [${targets.join(", ")}]`);
			await client.callTool<FlipJointResult>("flip_joint", { ids: targets });
			await paintSuccess(ev.action, {
				top: "Joint",
				main: "A ⇄ B",
				sub: targets.length === 1 ? "flipped" : `${targets.length} flipped`,
				accent: COLORS.ok,
			});
			streamDeck.logger.info(`BenchUp flip joint: ${targets.join(", ")}`);
		} catch (error) {
			await paintFailure(ev.action, "Joint", error);
		}
	}
}
