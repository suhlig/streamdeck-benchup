# ADR 0007: Grain remembers the last used direction and cycles on repeated presses

- Status: Accepted
- Date: 2026-12-20
- Relates to: ADR 0004 (short and long press gestures), ADR 0006 (double-press cycling), ADR 0008 (long press fires at threshold)
- Supersedes: ADR 0006

## Context

Grain is one of the choices a maker repeats many times in a row: shelves, tops, and rails run along X, while sides, legs, and stiles run along Z. The current Grain key stores a fixed axis per key and uses a double press to cycle that setting without touching the model. That cycle requires a 300 ms double-click window on every short press, and cycling lives behind a hidden double-click gesture.

The desired workflow is simpler and selection-driven. A maker selects a component and presses Grain once to give it the direction last used, then selects the next component and presses once again to assign that same direction. When the direction needs to change, the maker keeps the same selection and presses Grain again to advance X → Y → Z → X; the new direction becomes the last used direction and is inherited by the next component selected.

Two rules make this consistent:

- Selecting a different component or selection and pressing Grain assigns the remembered direction.
- Pressing Grain again while the same selection is still selected advances to the next direction and remembers it.

Without the selection check, every press on a new component would advance the direction and break repeatable assignment of one direction to many components.

## Decision

Grain keeps a project-scoped remembered direction and the selection fingerprint of the last successful Grain press.

- The remembered direction starts at X for a project. The plugin stores the direction together with the BenchUp project identity (project file, falling back to project name); when a different project is active, the remembered direction resets to X and the selection fingerprint is cleared.
- On a short press, the action reads the current selection. An empty selection fails with the existing hint and changes no state.
- If the current selection's sorted board ids differ from the last successful press's selection, the press applies the remembered direction to all selected boards.
- If the selection is the same as the last successful press's selection, the press advances the remembered direction with `nextAxis` (X → Y → Z → X) and applies the new direction to all selected boards.
- The direction and selection fingerprint are committed only after `set_grain` succeeds. A failed call leaves the remembered direction and last selection unchanged so a retry behaves the same.
- One press still sends exactly one `set_grain` call for all selected boards, so assigning a direction to a multi-board selection is one undo step.
- Long press continues to open this action's documentation (at the hold threshold; see ADR 0008). Short press executes immediately on release.
- The shared double-press gesture support in `BenchUpKeyAction` is removed because Grain is its only consumer. The 300 ms double-click delay and `onDoublePress` hook disappear; every key action executes a short press immediately on release as ADR 0004 originally described.
- The per-key `axis` setting and property inspector axis selector are removed from Grain. The key label shows the remembered or just-applied direction. Existing stored axis values are ignored and a key without state starts at X.

Example workflow:

| Step | Selection | Press result | Remembered direction |
| --- | --- | --- | --- |
| 1 | Shelf 1 | Applies X (new selection) | X |
| 2 | Shelf 2 | Applies X (new selection) | X |
| 3 | Side 1 | Applies X (new selection) | X |
| 4 | Side 1 (same selection) | Applies Y | Y |
| 5 | Side 1 (same selection) | Applies Z | Z |
| 6 | Side 2 | Applies Z (new selection) | Z |

## Consequences

### Positive

- No 300 ms gesture delay on Grain and no double-click gesture to discover; every short press runs immediately on release.
- A maker can assign the same direction to many components with one press each, without cycling between selections.
- Changing direction is explicit and sticky: press the same selection until the wanted axis appears, then every newly selected component inherits it.
- One Grain key and no property inspector configuration cover X, Y, and Z; the remembered direction remains visible on the key.
- Removing the generic double-click machinery simplifies `BenchUpKeyAction` and its tests.

### Negative and tradeoffs

- Cycling on the same selection applies intermediate axes. Reaching Z from a fresh X state on Side 1 takes three presses and can create unwanted intermediate grain changes and undo steps for that board; subsequent sides get Z in one press.
- A quick accidental second press while the same selection remains active advances the direction instead of repeating the same assignment.
- The press result depends on the previous successful press's selection, not only on the model and current selection. Restarting the plugin clears the selection fingerprint, so the next press applies the remembered direction rather than cycling.
- A different BenchUp project resets the remembered direction to X, so switching projects starts fresh rather than carrying the last direction across.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Keep ADR 0006 double-press cycling | Adds a 300 ms delay to every short press, hides cycling behind a gesture, and keeps axis configuration per key. |
| Advance on every single press regardless of selection | Selecting the next component would cycle to the next axis instead of repeating the last used direction, breaking repeatable assignment across components. |
| Use the current boards' grain values to decide whether to advance | Boards may be newly created with no grain or already changed outside the deck; the action's last successful selection is the explicit, predictable intent. |
| Three fixed Grain X/Y/Z keys | Spends three keys on a 5×3 deck and still needs configuration for a fourth state. |
| Cycle only on long press | Long press is already reserved for opening action documentation, and a hidden hold gesture is less discoverable than pressing the same selection again. |
| Keep the per-key axis setting as an override | Conflicts with a single remembered last-used direction and adds configuration the maker does not need. |
