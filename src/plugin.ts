import streamDeck from "@elgato/streamdeck";

import { AddJointAction } from "./actions/add-joint.js";
import { CheckModelAction } from "./actions/check-model.js";
import { CopyAction } from "./actions/copy.js";
import { CutListAction } from "./actions/cut-list.js";
import { DistributeAction } from "./actions/distribute.js";
import { EstimateAction } from "./actions/estimate.js";
import { FlipJointAction } from "./actions/flip-joint.js";
import { GrainAction } from "./actions/grain.js";
import { MaterialSlotAction } from "./actions/material-slot.js";
import { NudgeAction } from "./actions/nudge.js";
import { RedoAction } from "./actions/redo.js";
import { BridgeStatusAction } from "./actions/status.js";
import { UndoAction } from "./actions/undo.js";

streamDeck.logger.setLevel("info");

streamDeck.actions.registerAction(new UndoAction());
streamDeck.actions.registerAction(new RedoAction());
streamDeck.actions.registerAction(new CheckModelAction());
streamDeck.actions.registerAction(new CutListAction());
streamDeck.actions.registerAction(new EstimateAction());
streamDeck.actions.registerAction(new BridgeStatusAction());
streamDeck.actions.registerAction(new AddJointAction());
streamDeck.actions.registerAction(new FlipJointAction());
streamDeck.actions.registerAction(new CopyAction());
streamDeck.actions.registerAction(new DistributeAction());
streamDeck.actions.registerAction(new NudgeAction());
streamDeck.actions.registerAction(new GrainAction());
streamDeck.actions.registerAction(new MaterialSlotAction());

streamDeck.connect();
