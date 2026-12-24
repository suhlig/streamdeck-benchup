# ADR 0002: Action portfolio for a 5×3 Stream Deck

- Status: Accepted
- Date: 2026-12-19
- Supersedes in part: ADR 0001 (first action scope and follow-up roadmap)
- Superseded in part by: ADR 0005 (joinery actions moved to a dedicated profile page)
- Superseded in part by: [ADR 0010](0010-materials-page.md) (Material action retired; replaced by Material Slot keys)
- Superseded in part by: [ADR 0011](0011-remove-cut-list-action.md) (Cut List action removed)
- Superseded in part by: [ADR 0013](0013-viewport-framing-keys.md) (viewport framing actions added)

## Context

The first plugin release proved the pipeline with Undo, Redo, Check Model, Cut List, Estimate, and Bridge Status. Those actions were a proof of concept: four of the six are readouts or history commands, only one is a modeling operation, and the 5×3 profile spent a permanent key on connectivity status while providing no joinery, repetition, or fitting actions.

A furniture maker's workflow in BenchUp has two halves. At the screen, the mouse and keyboard handle geometry creation, numeric dimensions, and camera work. The repetitive, decision-shaped operations are selecting boards and applying a known choice: a joint type and its parameters, another copy at a known offset, an even shelf spacing, a standard panel thickness or material, a small fitting clearance, and the grain direction. The deck is also the natural place for a model health lamp (Check Model) and a one-press undo. It is not a good place for numeric entry, 2D camera navigation, picking a face or edge by pointer, or displaying a full cut-list table.

The target device for this decision is the 5×3 keypad layout only. Dials and touch strip on a Stream Deck + are out of scope for now.

## Decision

### Value proposition and documentation

The product and its README lead with the furniture-maker workflow, not with the plugin architecture. The short version lives at the top of the README; the long version, action reference, settings, and workflow recipes live in `docs/actions.md`. Architecture and interaction decisions remain in ADRs.

### Keep, demote, and remove

- **Keep Undo and Redo** as the history pair; every deck press is one undo step, so undo is the safety net for deck-made edits.
- **Keep Check Model** and treat it as the model health lamp: validation is the right feedback after joinery and fitting. It stays on the main page. Jumping to the offending board via `select` is follow-up work, not P1.
- **Keep Cut List** as an action, but its current key summary and plugin-log output are acknowledged as insufficient for shop use. Exporting or copying a usable cut list is P2.
- **Demote Estimate and Bridge Status** out of the default main page. Both remain available in the plugin's action list for a reports or setup folder. Bridge Status is diagnostic, not a making task, and its 10-second polling is unnecessary background traffic; failed actions already alert on the key.
- **Drop Create Board Preset** from the roadmap. Creating a board from nothing needs a position, and placing it is not a good keypad interaction. Copying an existing board or group and nudging it is the natural furniture workflow.
- **Keep camera, navigation, and render preview out of scope** as recorded in ADR 0001; the three live viewport framing actions are added by [ADR 0013](0013-viewport-framing-keys.md), while orbit, pan, zoom, reset camera, and standard views remain out of scope.

### P1 additions

Add the following selection-aware actions, all with per-action settings:

- **Add Joint** with presets for shelf groove, mortise & tenon, dovetail, finger joint, half-lap, and rabbet.
- **Flip Joint** to swap the A/B roles when the joint guess is reversed.
- **Copy** to duplicate the selection by a configured offset, covering shelves, slats, drawer fronts, dividers, and component instances.
- **Nudge** to move the selection by a configured signed distance along one axis, left or right ±1 mm on separate keys as needed.
- **Distribute** to space selected shelves or slats evenly between the surrounding boards.
- **Grain** to assign grain direction along X, Y, or Z on the selection.
- **Material** to apply a stock material name, grain, and tag preset as one batch.

These actions are specified in ADR 0003.

### P2 and later

- Cut List export or copy to a usable report; Estimate stays reporting-only.
- Check Model issue cycling and jumping to the offending boards with `select`.
- Change Thickness presets, edge profile presets, Make Component, and Select by tag.
- Destructive actions such as Remove Joint and Erase only on a secondary page with a confirmation gesture.
- Stream Deck + dials for nudge, thickness, and rotate if the target hardware expands.

### Main 5×3 layout

The bundled profile ships as a flat 15-key page so no folder configuration is required:

| | | | | |
| --- | --- | --- | --- | --- |
| Undo | Redo | Check Model | Cut List | Grain X |
| Add Joint (Shelf groove) | Add Joint (Mortise & tenon) | Add Joint (Dovetail) | Add Joint (Finger) | Flip Joint |
| Copy | Distribute | Nudge Z −1 | Nudge Z +1 | Material |

The Material key in the shipped profile has no preset and asks for its stock material name in the property inspector. Estimate and Bridge Status are intentionally not on the main page.

## Consequences

### Positive

- The main page is dominated by modeling actions that have no natural keyboard shortcut, while validation and history stay one press away.
- Joint presets encode woodworking recipe defaults and make roles and parameters explicit, so the deck does more than replay CLI commands.
- The deck layout matches the documented furniture workflow; a new user can follow the bookcase, table, and drawer scenarios directly.

### Negative and tradeoffs

- Every allocated key pushes a readout off the main page; Estimate and Bridge Status now need a second page or folder when wanted.
- Selection-aware actions depend on `get_selection` and on a role heuristic for asymmetric joints; Flip A/B is mandatory companion behaviour, and mixed selections fail with instructions.
- The flat profile cannot show every useful nudge axis or copy distance at once; users will custom-load keys in the property inspector.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Keep the MVP six on the main page and add a second page for modeling | The main page would remain mostly history and readouts, hiding the actual furniture value behind navigation. |
| Dedicated keys per joint with hard-coded parameters and no settings | Inflexible for different board thicknesses and recipes; a single Add Joint action with a preset selector keeps the manifest small. |
| Create Board Preset key | Position and size entry belong in the editor or an agent batch, not on a keypad. Copy plus Nudge covers repeated parts. |
| Bridge Status as an always-on main key | Connectivity is only interesting when broken; action failures and a setup-page key cover it without permanent polling noise. |
| Thickness, rotate, and continuous nudge on dials now | The target device has no dials; the key action types still leave room to add dials later. |
