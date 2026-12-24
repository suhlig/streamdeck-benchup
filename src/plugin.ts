import streamDeck from "@elgato/streamdeck";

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
import { handleLogCommand, parseLogCommand, pluginLogDirectory } from "./logging.js";
import { installErrorCapture } from "./plugin-errors.js";

installErrorCapture();
streamDeck.logger.setLevel("info");
streamDeck.logger.info(`BenchUp: plugin log directory ${pluginLogDirectory()}`);

streamDeck.actions.registerAction(new UndoAction());
streamDeck.actions.registerAction(new RedoAction());
streamDeck.actions.registerAction(new CheckModelAction());
streamDeck.actions.registerAction(new EstimateAction());
streamDeck.actions.registerAction(new BridgeStatusAction());
streamDeck.actions.registerAction(new AddJointAction());
streamDeck.actions.registerAction(new FlipJointAction());
streamDeck.actions.registerAction(new CopyAction());
streamDeck.actions.registerAction(new DistributeAction());
streamDeck.actions.registerAction(new NudgeAction());
streamDeck.actions.registerAction(new GrainAction());
streamDeck.actions.registerAction(new ViewportAction());
streamDeck.actions.registerAction(new MaterialSlotAction());
streamDeck.actions.registerAction(new ErrorConsoleAction());

streamDeck.ui.onSendToPlugin((ev) => {
	if (parseLastErrorCommand(ev.payload)) {
		void streamDeck.ui.sendToPropertyInspector(lastErrorPayload()).catch(() => undefined);
		return;
	}
	const command = parseLogCommand(ev.payload);
	if (!command) {
		return;
	}
	void handleLogCommand(command)
		.then((payload) => streamDeck.ui.sendToPropertyInspector(payload))
		.catch((error) => {
			streamDeck.logger.warn(`BenchUp: log command ${command} failed: ${String(error)}`);
		});
});

streamDeck.connect();
