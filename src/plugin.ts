import streamDeck from "@elgato/streamdeck";

import { CheckModelAction } from "./actions/check-model.js";
import { CutListAction } from "./actions/cut-list.js";
import { EstimateAction } from "./actions/estimate.js";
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

streamDeck.connect();
