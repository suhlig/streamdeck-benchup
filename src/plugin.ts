import streamDeck from "@elgato/streamdeck";

import { resolveConfig } from "./benchup/config.js";
import { AddJointAction } from "./actions/add-joint.js";
import { CheckModelAction } from "./actions/check-model.js";
import { CopyAction } from "./actions/copy.js";
import { DistributeAction } from "./actions/distribute.js";
import { EstimateAction } from "./actions/estimate.js";
import { FlipJointAction } from "./actions/flip-joint.js";
import { GrainAction } from "./actions/grain.js";
import { MaterialSlotAction } from "./actions/material-slot.js";
import { NudgeAction } from "./actions/nudge.js";
import { RedoAction } from "./actions/redo.js";
import { BridgeStatusAction } from "./actions/status.js";
import { UndoAction } from "./actions/undo.js";
import { ViewportAction } from "./actions/viewport.js";
import { ErrorConsoleAction } from "./actions/error-console.js";
import { lastErrorPayload, parseLastErrorCommand } from "./last-error.js";
import { applyPluginLogLevel, currentPluginLogLevel, initialPluginLogLevel, parsePluginLogLevel } from "./log-level.js";
import { handleLogCommand, parseLogCommand, pluginLogDirectory } from "./logging.js";
import { installErrorCapture } from "./plugin-errors.js";
import { readStoredSettings } from "./settings.js";

installErrorCapture();
applyPluginLogLevel(initialPluginLogLevel());
streamDeck.logger.info(`BenchUp: plugin log directory ${pluginLogDirectory()}`);
streamDeck.logger.debug(`BenchUp: initial log level ${currentPluginLogLevel()}`);

const actions = [
	new UndoAction(),
	new RedoAction(),
	new CheckModelAction(),
	new EstimateAction(),
	new BridgeStatusAction(),
	new AddJointAction(),
	new FlipJointAction(),
	new CopyAction(),
	new DistributeAction(),
	new NudgeAction(),
	new GrainAction(),
	new ViewportAction(),
	new MaterialSlotAction(),
	new ErrorConsoleAction(),
];
for (const action of actions) {
	streamDeck.actions.registerAction(action);
}
streamDeck.logger.debug(`BenchUp: registered ${actions.length} actions`);

streamDeck.ui.onSendToPlugin((ev) => {
	if (parseLastErrorCommand(ev.payload)) {
		streamDeck.logger.debug("BenchUp: property inspector requested the last error");
		void streamDeck.ui.sendToPropertyInspector(lastErrorPayload()).catch(() => undefined);
		return;
	}
	const command = parseLogCommand(ev.payload);
	if (!command) {
		streamDeck.logger.debug("BenchUp: ignored an unknown property inspector message");
		return;
	}
	streamDeck.logger.debug(`BenchUp: property inspector requested ${command}`);
	void handleLogCommand(command)
		.then((payload) => {
			if (!payload.ok) {
				streamDeck.logger.warn(`BenchUp: log command ${command} failed: ${payload.error ?? "unknown error"}`);
			}
			return streamDeck.ui.sendToPropertyInspector(payload);
		})
		.catch((error) => {
			streamDeck.logger.warn(`BenchUp: log command ${command} failed: ${String(error)}`);
		});
});

void streamDeck
	.connect()
	.then(async () => {
		streamDeck.logger.debug("BenchUp: connected to Stream Deck");
		const stored = await readStoredSettings();
		const storedLevel = parsePluginLogLevel(stored.logLevel);
		if (storedLevel !== undefined && storedLevel !== currentPluginLogLevel()) {
			const applied = applyPluginLogLevel(storedLevel);
			streamDeck.logger.info(`BenchUp: restored log level ${applied}`);
		}
		const config = resolveConfig(stored);
		streamDeck.logger.info(
			`BenchUp: ready (mode=${config.mode}, token=${config.token ? "set" : "unset"}, project=${config.projectPath ? "set" : "unset"}, bridgePort=${config.bridgePort ?? "default"}, logLevel=${currentPluginLogLevel()})`,
		);
	})
	.catch((error) => {
		streamDeck.logger.warn(`BenchUp: could not connect to Stream Deck: ${String(error)}`);
	});
