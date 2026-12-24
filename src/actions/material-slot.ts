import streamDeck, {
	action,
	type DidReceiveSettingsEvent,
	type KeyAction,
	type KeyUpEvent,
	type WillAppearEvent,
	type WillDisappearEvent,
} from "@elgato/streamdeck";

import { BenchUpError, describeError, shortError } from "../benchup/errors.js";
import { projectKeyOf, readSelectedObjects } from "../benchup/selection.js";
import type { SceneResult, SetMaterialResult } from "../benchup/types.js";
import { getBenchUp } from "../settings.js";
import { BenchUpKeyAction } from "./base.js";
import { truncate } from "./helpers.js";
import {
	extractInUseMaterials,
	MATERIAL_SLOT_COUNT,
	materialDimensions,
	materialSlotValue,
	reconcileMaterialSlots,
	type InUseMaterial,
} from "./material-slots.js";
import { COLORS, paintFailure, paintKey, paintSuccess, type KeyLike } from "./ui.js";

type MaterialSlotSettings = {
	slot?: number | string;
};

type VisibleSlot = {
	action: KeyAction<MaterialSlotSettings>;
	settings: MaterialSlotSettings;
};

@action({ UUID: "it.uhlig.benchup.material-slot" })
export class MaterialSlotAction extends BenchUpKeyAction<MaterialSlotSettings> {
	private readonly visible = new Map<string, VisibleSlot>();
	private timer: NodeJS.Timeout | undefined;
	private refreshPromise: Promise<void> | undefined;
	private slots: Record<string, string> = {};
	private materials = new Map<string, InUseMaterial>();
	private loaded = false;
	private loadError: unknown;
	private lastRefreshError: string | undefined;
	private lastOverflow = "";

	constructor() {
		super("material-slot");
	}

	override async onWillAppear(ev: WillAppearEvent<MaterialSlotSettings>): Promise<void> {
		if (!ev.action.isKey()) {
			return;
		}
		const action = ev.action;
		const settings = ev.payload.settings ?? {};
		streamDeck.logger.debug(`BenchUp material-slot: key appeared (${action.id}) slot=${materialSlotValue(settings.slot)}`);
		this.visible.set(action.id, { action, settings });
		this.ensureTimer();
		const refreshTask = this.refresh();
		await this.paint(action, settings);
		await refreshTask;
	}

	override async onDidReceiveSettings(ev: DidReceiveSettingsEvent<MaterialSlotSettings>): Promise<void> {
		if (!ev.action.isKey()) {
			return;
		}
		const action = ev.action;
		const settings = ev.payload.settings ?? {};
		streamDeck.logger.debug(`BenchUp material-slot: settings changed (${action.id}) slot=${materialSlotValue(settings.slot)}`);
		const entry = this.visible.get(action.id);
		if (entry) {
			entry.settings = settings;
			await this.paint(entry.action, settings);
		} else {
			await this.paint(action, settings);
		}
	}

	override onWillDisappear(ev: WillDisappearEvent<MaterialSlotSettings>): void {
		super.onWillDisappear(ev);
		streamDeck.logger.debug(`BenchUp material-slot: key disappeared (${ev.action.id})`);
		this.visible.delete(ev.action.id);
		if (this.visible.size === 0 && this.timer) {
			clearInterval(this.timer);
			this.timer = undefined;
		}
	}

	protected async onShortPress(ev: KeyUpEvent<MaterialSlotSettings>): Promise<void> {
		const settings = ev.payload.settings ?? {};
		const slot = materialSlotValue(settings.slot);
		try {
			streamDeck.logger.debug(`BenchUp material-slot: running slot ${slot}`);
			if (!this.loaded) {
				await this.refresh();
				if (!this.loaded) {
					throw this.loadError ?? new BenchUpError("Could not read the project materials.");
				}
			}
			const materialId = this.slots[String(slot)];
			if (!materialId) {
				throw new BenchUpError("This material slot is empty.", {
					hint: "Assign the material in BenchUp first.",
				});
			}

			const { client } = await getBenchUp();
			const selection = await readSelectedObjects(client);
			const ids = selection.objects.map((object) => object.id);
			streamDeck.logger.debug(`BenchUp material-slot: selected ${ids.length} object(s)`);
			if (ids.length === 0) {
				throw new BenchUpError("Select at least one board.", {
					hint: "Select the boards, then press the material key.",
				});
			}

			await client.callTool<SetMaterialResult>("set_material", { ids, material_id: materialId });
			const material = this.materials.get(materialId);
			await paintSuccess(ev.action, {
				top: "Material",
				main: material ? truncate(material.name, 8) : "APPLIED",
				sub: "applied",
				accent: COLORS.ok,
			});
			streamDeck.logger.info(`BenchUp material slot ${slot}: ids=${ids.join(", ")} material=${materialId}`);
		} catch (error) {
			await paintFailure(ev.action, "Material", error);
		}
	}

	private ensureTimer(): void {
		if (this.timer) {
			return;
		}
		streamDeck.logger.debug("BenchUp materials: refresh timer started");
		this.timer = setInterval(() => {
			void this.refresh();
		}, 10_000);
		this.timer.unref?.();
	}

	private refresh(): Promise<void> {
		if (this.refreshPromise) {
			return this.refreshPromise;
		}
		let task: Promise<void>;
		task = this.refreshNow().finally(() => {
			if (this.refreshPromise === task) {
				this.refreshPromise = undefined;
			}
		});
		this.refreshPromise = task;
		return task;
	}

	private async refreshNow(): Promise<void> {
		try {
			const { client, stored } = await getBenchUp();
			const scene = await client.callTool<SceneResult>("get_scene", {});
			const project = projectKeyOf(scene);
			const materials = extractInUseMaterials(scene);
			const reconciled = reconcileMaterialSlots(
				{ project: stored.materialProject, slots: stored.materialSlots },
				project,
				materials,
			);
			this.slots = reconciled.slots;
			this.materials = new Map(materials.map((material) => [material.id, material]));
			const wasLoaded = this.loaded;
			const hadError = this.loadError !== undefined;
			this.loaded = true;
			this.loadError = undefined;
			this.lastRefreshError = undefined;
			if (hadError) {
				streamDeck.logger.info(`BenchUp materials: project materials refreshed after an error (${materials.length} material(s))`);
			} else if (!wasLoaded) {
				streamDeck.logger.info(`BenchUp materials: loaded ${materials.length} material(s) into ${Object.keys(reconciled.slots).length} slot(s)`);
			} else {
				streamDeck.logger.debug(`BenchUp materials: refreshed ${materials.length} material(s)`);
			}
			if (reconciled.changed) {
				streamDeck.logger.debug(`BenchUp materials: slot bindings changed for project ${reconciled.project || "unknown"}`);
				try {
					await streamDeck.settings.setGlobalSettings({
						...stored,
						materialProject: reconciled.project,
						materialSlots: reconciled.slots,
					});
				} catch (error) {
					streamDeck.logger.warn(`BenchUp materials: could not save slot bindings: ${String(error)}`);
				}
			}
			this.logOverflow(reconciled.overflow);
			await this.paintAll();
		} catch (error) {
			this.loadError = error;
			const message = describeError(error);
			if (message !== this.lastRefreshError) {
				this.lastRefreshError = message;
				streamDeck.logger.warn(`BenchUp materials: ${message}`);
			} else {
				streamDeck.logger.debug(`BenchUp materials: ${message} (still failing)`);
			}
			if (!this.loaded) {
				for (const entry of this.visible.values()) {
					await paintKey(entry.action, {
						top: "Material",
						main: "ERR",
						sub: shortError(error, 18),
						accent: COLORS.error,
					});
				}
			}
		}
	}

	private logOverflow(overflow: InUseMaterial[]): void {
		const key = overflow.map((material) => material.id).join(",");
		if (key === this.lastOverflow) {
			return;
		}
		this.lastOverflow = key;
		if (overflow.length > 0) {
			streamDeck.logger.warn(
				`BenchUp materials: ${overflow.length} material(s) beyond the first ${MATERIAL_SLOT_COUNT} slots: ${overflow
					.map((material) => material.name)
					.join(", ")}`,
			);
		}
	}

	private async paintAll(): Promise<void> {
		for (const entry of this.visible.values()) {
			await this.paint(entry.action, entry.settings);
		}
	}

	private async paint(action: KeyLike, settings: MaterialSlotSettings): Promise<void> {
		const slot = materialSlotValue(settings.slot);
		const materialId = this.slots[String(slot)];
		const material = materialId ? this.materials.get(materialId) : undefined;
		if (!material) {
			await paintKey(action, {
				top: "Material",
				main: "EMPTY",
				sub: "in BenchUp",
				accent: COLORS.neutral,
			});
			return;
		}
		const dimensions = materialDimensions(material);
		await paintKey(action, {
			top: "Material",
			main: truncate(material.name, 8),
			sub: dimensions ? truncate(dimensions, 18) : undefined,
			accent: COLORS.action,
		});
	}
}
