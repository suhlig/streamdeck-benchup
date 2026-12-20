import streamDeck, { action, type DidReceiveSettingsEvent, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import { BenchUpError } from "../benchup/errors.js";
import { boundsOf, readSelectedObjects } from "../benchup/selection.js";
import type { AddJointResult, CheckModelResult, SceneObject } from "../benchup/types.js";
import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { chooseJointRoles, resolveJointSettings, type JointSettings } from "./joint-presets.js";
import { truncate } from "./helpers.js";
import { COLORS, paintFailure, paintKey, paintSuccess } from "./ui.js";

function defaultBadge(settings: JointSettings) {
	const joint = resolveJointSettings(settings);
	return { top: "Joint", main: joint.short, sub: truncate(joint.label, 18), accent: COLORS.action };
}

function toRoleCandidate(object: SceneObject) {
	const bounds = boundsOf(object);
	if (!bounds) {
		throw new BenchUpError(`Board ${object.id} has no extent.`, { hint: "Select plain boards, not dimensions or loose geometry." });
	}
	return { id: object.id, bounds, name: object.name };
}

@action({ UUID: "it.uhlig.benchup.add-joint" })
export class AddJointAction extends BenchUpKeyAction<JointSettings> {
	constructor() {
		super("add-joint");
	}

	override async onWillAppear(ev: WillAppearEvent<JointSettings>): Promise<void> {
		if (ev.action.isKey()) {
			await paintKey(ev.action, defaultBadge(ev.payload.settings ?? {}));
		}
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<JointSettings>): Promise<void> {
		if (ev.action.isKey()) {
			await paintKey(ev.action, defaultBadge(ev.payload.settings ?? {}));
		}
	}

	protected async onShortPress(ev: KeyUpEvent<JointSettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		const joint = resolveJointSettings(settings);
		try {
			const { client } = await getBenchUp();
			const selection = await readSelectedObjects(client);
			const selectedBoards = new Map(selection.objects.map((object) => [object.id, object]));
			const boards = selection.ids.map((id) => selectedBoards.get(id)).filter((object): object is SceneObject => object !== undefined);
			if (boards.length !== 2 || selection.ids.length !== 2) {
				throw new BenchUpError("Select exactly two boards.", {
					hint: "Select the board that enters the other and the board that receives it.",
				});
			}

			const roles = chooseJointRoles(toRoleCandidate(boards[0]!), toRoleCandidate(boards[1]!), Boolean(settings.swapRoles));
			const args: Record<string, unknown> = { a: roles.a, b: roles.b, kind: joint.kind };
			if (Object.keys(joint.params).length > 0) {
				args.params = joint.params;
			}

			const done = await client.batch([
				{ tool: "add_joint", arguments: args },
				{ tool: "check_model", arguments: { only_new: true } },
			]);
			const jointResult = (done.results?.[0] ?? {}) as AddJointResult;
			const check = (done.results?.[1] ?? {}) as CheckModelResult;
			const issues = check.issues ?? [];
			const reversed = issues.some((issue) => issue.kind === "joint_roles_reversed");

			if (reversed) {
				await paintKey(ev.action, { top: "Joint", main: joint.short, sub: "Flip A/B?", accent: COLORS.warn });
				await ev.action.showAlert().catch(() => undefined);
				streamDeck.logger.warn(`BenchUp add joint ${joint.kind} (a=${roles.a}, b=${roles.b}): roles look reversed`);
				return;
			}

			const errors = check.errors ?? 0;
			const warnings = check.warnings ?? 0;
			if (errors > 0 || warnings > 0) {
				await paintKey(ev.action, {
					top: "Joint",
					main: joint.short,
					sub: errors > 0 ? `${errors} error${errors === 1 ? "" : "s"}` : `${warnings} warning${warnings === 1 ? "" : "s"}`,
					accent: errors > 0 ? COLORS.error : COLORS.warn,
				});
				await ev.action.showAlert().catch(() => undefined);
				streamDeck.logger.warn(`BenchUp add joint ${joint.kind} (a=${roles.a}, b=${roles.b}): ${errors} errors, ${warnings} warnings`);
				return;
			}

			await paintSuccess(ev.action, {
				top: "Joint",
				main: joint.short,
				sub: jointResult.joint_id !== undefined ? `joint ${jointResult.joint_id}` : "done",
				accent: COLORS.ok,
			});
			streamDeck.logger.info(`BenchUp add joint ${joint.kind}: a=${roles.a} b=${roles.b} joint=${jointResult.joint_id ?? "?"}`);
		} catch (error) {
			await paintFailure(ev.action, "Joint", error);
		}
	}
}
