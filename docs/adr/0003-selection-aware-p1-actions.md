# ADR 0003: Selection-aware P1 actions and single-step batches

- Status: Accepted
- Date: 2026-12-19
- Amended by: [ADR 0009](0009-pocket-based-joint-presets.md) (pocket-based joint presets)
- Superseded in part by: [ADR 0010](0010-materials-page.md) (configured Material action retired; replaced by Material Slot keys)

## Context

P1 adds actions that operate on the designer's current selection: Add Joint, Flip Joint, Copy, Nudge, Distribute, Grain, and Material. The BenchUp CLI exposes the needed tools (`get_selection`, `get_scene`, `add_joint`, `flip_joint`, `create_copy`, `move`, `distribute`, `set_grain`, `set_material`, `tag`, `check_model`) and batch execution through `benchup call <target> --batch -`.

Three constraints shape the implementation. Selection order is not guaranteed and must not be trusted for asymmetric joints. Every mutating call is its own undo step unless calls are combined in one batch, so each key press must map to exactly one batch. A plugin action can have per-action settings, whereas connection details are global, so the property inspector must separate key-specific settings from connection settings.

## Decision

### Selection and scene reads

`get_selection` is the source of selected entity ids. The result is normalised from either a list of ids or a list of entity summaries; if the selection list is empty, object summaries in the same result are used as a fallback. When geometry is needed, selected ids are resolved with `get_scene` filtered to those ids. Actions reject empty selection or mixed/non-board selections with a short key hint instead of guessing.

### Add Joint

One `Add Joint` action type carries a preset in its per-action settings: shelf groove, mortise & tenon, dovetail, finger joint, half-lap, rabbet, or custom with explicit kind. Presets carry recipe defaults (for example mortise & tenon width ratio 0.33 and height ratio 0.75, dovetail four tails) and allow per-key overrides of width ratio, height ratio, dovetail count, finger count, taper, clearance, trim, and kept end.

The selection must contain exactly two boards. The role heuristic makes the thinner board `a` (the board that enters: shelf into side, apron into leg, back into side, drawer side into front); equal thickness falls back to the smaller-volume board. This matches the woodworking recipes in BenchUp's guide. A per-key `swapRoles` setting flips the guess for unusual assemblies.

The press sends `add_joint` followed by `check_model {"only_new":true}` as one batch, so adding and validating is one undo step. A `joint_roles_reversed` issue from the check is surfaced immediately as an amber `Flip A/B?` state and an alert instead of pretending success. Other errors and warnings are shown as counts with an amber or red accent. Successful keys show the joint number.

### Flip Joint

`Flip Joint` flips selected joints, or the joints whose `a` and `b` are both selected boards. It reads the joint list from the scene and sends one `flip_joint` call with the matching joint ids. If neither a joint nor both joined boards are selected, the key alerts with a hint.

### Copy

`Copy` duplicates every selected object by a per-key offset. Defaults are `[0, 0, 100]` mm; once any offset field is configured, unset components count as zero. All selected objects are copied in one batch of `create_copy` calls so a multi-board copy is one undo step. A zero offset is refused with a property hint. The key label shows the offset in compact form (`+100 Z`).

### Nudge

`Nudge` moves every selected object along one configured axis by a signed millimetre distance using one `move` call. The default is Z −1 mm. Each key carries one axis and distance; placing several keys gives the maker a small fitting pad without a modal dial. A zero distance is refused. The key label shows the axis and signed delta (`Z -1`).

### Distribute

`Distribute` spaces at least two selected boards along the configured axis (Z by default), with gap or centre placement and gap or flush ends. The CLI requires explicit `from_mm` and `to_mm`. Unless the per-key From/To values are set, the plugin computes them from the surrounding scene: it takes the nearest unselected boards below and above the selection along the axis that overlap the selection on the other two axes, and uses their inner faces. In a carcass with bottom and top boards this yields the inner bottom and inner top. Selected boards are sorted by their centre along the axis before the `distribute` call. The resulting `gap_mm` is shown on the key (`388 mm`). If no enclosing boards exist and no From/To values are configured, the key alerts with instructions instead of inventing a range.

### Grain and Material

`Grain` sets `set_grain` for the selection to a per-key axis (X by default). It exists as its own key because wrong grain direction is a common, visually expensive mistake.

`Material` applies configured stock material, grain, and tag changes to the selection in one batch. The material name is matched case-insensitively against `list_stock_materials`; a UUID is accepted as an exact id. Missing or ambiguous names fail with the available material names in the hint. Empty configuration is refused. Setting material, grain, and tag together is one undo step.

### Client, settings, and feedback

`BenchUpClient` gains a `batch(calls)` method that writes JSON lines to `benchup call <target> --batch -` and parses the batch result. All CLI operations, including the existing single calls, pass through one shared module-level queue so rapid key presses cannot interleave changes. Compound actions always use the batch path.

Key-specific settings are stored in action settings; the connection mode, binary path, project path, pairing token, bridge port, and docs URL remain in global settings. The property inspector renders the fields for the current action UUID and sends `setSettings`; settings changes repaint the key badge immediately via `onDidReceiveSettings`.

New actions share a badge-in-key rendering convention: dark badge, accent bar, short uppercase title, main value, tiny subtext, with green for success, amber for warnings or role uncertainty, red for errors, and blue for idle. Errors are also logged with hint text, while the key carries a short version.

## Consequences

### Positive

- Every P1 press is exactly one undo step, including joint plus validation and material plus grain plus tag.
- Joint presets carry furniture-making defaults and explain role reversals on the key, so a wrong guess is a one-button correction rather than a hidden geometry problem.
- Distribute works on the common carcass layout without asking the maker to read raw coordinates; explicit From/To remains an escape hatch.
- Tests cover selection normalisation, joint roles and presets, copy/nudge labels, distribute bounds, and real CLI batch and flip behaviour.

### Negative and tradeoffs

- The role heuristic is intentionally simple; unusual rotated boards or equal boards can require Swap A/B or Flip Joint.
- Distribute auto-bounds only reasons about axis-aligned enclosing boards that overlap the selection; complex assemblies need explicit From/To.
- Material name lookup depends on the project's stock material names; duplicate names with different sizes cannot be distinguished by name, so UUID entry is the escape hatch.
- Selection must be made in the BenchUp app with the mouse or another tool before pressing a selection-aware key; the deck cannot build a multi-board selection by itself.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Separate action type per joint preset | Bloats the manifest and duplicates settings; one Add Joint type with preset settings is simpler and still appears as several configured keys in the profile. |
| Trust selection order for A/B roles | BenchUp does not guarantee click order; the thinner/smaller heuristic matches the recipes and Swap/Flip covers exceptions. |
| One `benchup call` per selected object / per change | Each call would create an undo entry; `--batch` is required for one-step behaviour. |
| Ask for From/To on every Distribute press | Requires reading model coordinates; auto-detecting the enclosing carcass is the normal furniture workflow, with explicit values as fallback. |
| One combined Material/Grain/Nudge mega-action | Makes the key label ambiguous and the property inspector crowded; separate action types stay legible and composable. |
