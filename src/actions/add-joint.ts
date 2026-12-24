import streamDeck, { action, type DidReceiveSettingsEvent, type KeyUpEvent, type WillAppearEvent } from "@elgato/streamdeck";

import { BenchUpError } from "../benchup/errors.js";
import { boundsOf, readSelectedObjects } from "../benchup/selection.js";
import type { AddJointResult, BatchCall, CheckModelResult, ObjectDetail, SceneObject } from "../benchup/types.js";
import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import {
	chooseJointRoles,
	extensionFace,
	isPocketJointKind,
	jointFailure,
	resolveJointSettings,
	seamExtension,
	touchRelation,
	touchingCarrier,
	type JointSettings,
} from "./joint-presets.js";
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
		const settings = ev.payload.settings ?? {};
		streamDeck.logger.debug(`BenchUp add-joint: key appeared (${ev.action.id}) preset=${resolveJointSettings(settings).presetId}`);
		if (ev.action.isKey()) {
			await paintKey(ev.action, defaultBadge(settings));
		}
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<JointSettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		streamDeck.logger.debug(`BenchUp add-joint: settings changed (${ev.action.id}) preset=${resolveJointSettings(settings).presetId}`);
		if (ev.action.isKey()) {
			await paintKey(ev.action, defaultBadge(settings));
		}
	}

	protected async onShortPress(ev: KeyUpEvent<JointSettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		const joint = resolveJointSettings(settings);
		try {
			streamDeck.logger.debug(`BenchUp add-joint: running ${joint.kind} (preset=${joint.presetId}, swap=${Boolean(settings.swapRoles)})`);
			await paintKey(ev.action, { top: "Joint", main: joint.short, sub: "adding…", accent: COLORS.action });
			const { client } = await getBenchUp();
			const selection = await readSelectedObjects(client);
			const selectedBoards = new Map(selection.objects.map((object) => [object.id, object]));
			const boards = selection.ids.map((id) => selectedBoards.get(id)).filter((object): object is SceneObject => object !== undefined);
			streamDeck.logger.debug(`BenchUp add-joint: selected ids=[${selection.ids.join(", ")}]`);
			if (boards.length !== 2 || selection.ids.length !== 2) {
				throw new BenchUpError("Select exactly two boards.", {
					hint: "Select the board that enters the other and the board that receives it.",
				});
			}

			const first = toRoleCandidate(boards[0]!);
			const second = toRoleCandidate(boards[1]!);
			const swap = Boolean(settings.swapRoles);
			let roles = chooseJointRoles(first, second, swap);
			let extension: ReturnType<typeof seamExtension> | undefined;
			if (isPocketJointKind(joint.kind)) {
				const relation = touchRelation(first.bounds, second.bounds);
				if (relation.kind === "gap") {
					throw new BenchUpError("These boards do not touch.", {
						hint: "Bring their meeting faces together; the plugin adds the 0.1 mm seam overlap automatically.",
					});
				}
				if (relation.kind === "touch") {
					const stem = touchingCarrier(first, second, relation.axis);
					if (stem !== undefined) {
						const carrier = stem === first.id ? first : second;
						const receiver = stem === first.id ? second : first;
						roles = swap ? { a: receiver.id, b: carrier.id } : { a: carrier.id, b: receiver.id };
					}
					const carrier = roles.a === first.id ? first : second;
					const receiver = roles.a === first.id ? second : first;
					extension = seamExtension(carrier, receiver, relation.axis);
				}
			}
			streamDeck.logger.debug(`BenchUp add-joint: roles a=${roles.a} b=${roles.b}${extension === undefined ? "" : ` seam board=${extension.boardId} axis=${extension.axis}`}`);
			const args: Record<string, unknown> = { a: roles.a, b: roles.b, kind: joint.kind };
			if (Object.keys(joint.params).length > 0) {
				args.params = joint.params;
			}

			const calls: BatchCall[] = [];
			if (extension !== undefined) {
				const detail = await client.callTool<ObjectDetail>("get_object", { id: extension.boardId });
				const faceId = extensionFace(detail.faces ?? [], extension.axis, extension.extendsMax, extension.planeMm);
				if (faceId === undefined) {
					throw new BenchUpError("Could not find the board's end face to extend.", {
						hint: "Use a plain rectangular board, or extend the touching end manually before adding the joint.",
					});
				}
				calls.push({ tool: "push_pull", arguments: { face_id: faceId, distance_mm: extension.distanceMm } });
			}
			calls.push({ tool: "add_joint", arguments: args });
			calls.push({ tool: "check_model", arguments: { only_new: true } });
			const done = await client.batch(calls);
			streamDeck.logger.debug(`BenchUp add-joint: batch ran ${calls.length} call(s)`);
			const offset = extension === undefined ? 0 : 1;
			const jointResult = (done.results?.[offset] ?? {}) as AddJointResult;
			const check = (done.results?.[offset + 1] ?? {}) as CheckModelResult;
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
			streamDeck.logger.info(
				`BenchUp add joint ${joint.kind}: a=${roles.a} b=${roles.b} joint=${jointResult.joint_id ?? "?"}${extension === undefined ? "" : " (seam +0.1 mm)"}`,
			);
		} catch (error) {
			const failure = jointFailure(error, joint.kind);
			const reported = failure.hint !== undefined ? new BenchUpError(failure.message ?? "these boards do not overlap", { hint: failure.hint }) : error;
			await paintFailure(ev.action, "Joint", reported, failure.main, failure.sub);
		}
	}
}
