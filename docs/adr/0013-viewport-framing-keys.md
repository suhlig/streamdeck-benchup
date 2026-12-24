# ADR 0013: Viewport framing keys

- Status: Accepted
- Date: 2026-12-24
- Supersedes in part: [ADR 0001](0001-benchup-stream-deck-plugin.md) (camera and navigation out of scope), [ADR 0002](0002-stream-deck-action-portfolio.md) (camera, navigation, and render preview out of scope)

## Context

BenchUp 0.8.1 added three live-only framing commands to the CLI and MCP: `fit_view`, `fit_selection_view`, and `center_view_on_origin`. They take no arguments, change only the active camera, and create no undo entry. Orbit, pan, zoom, reset camera, standard views, and saved views remain outside the CLI and MCP, and continuous 2D camera navigation is still a poor fit for a Stream Deck key.

The plugin's Main page has a free middle row, and the existing action portfolio already uses one action type with per-key settings for related variants: Add Joint carries a preset, Nudge carries an axis and distance, and Material Slot carries a slot number. Framing is a repeated, decision-shaped action during modeling: refit the model after adding parts, frame the current selection, or recover a lost view by centering on the origin.

## Decision

### Action and modes

Add one **Viewport** action type, `it.uhlig.benchup.viewport`, with a per-key `mode` setting:

- **Fit model** (`fit-model`, default) — calls `fit_view`.
- **Fit selection** (`fit-selection`) — calls `fit_selection_view`.
- **Center origin** (`center-origin`) — calls `center_view_on_origin`.

Each press makes one live CLI call with `{}`. Viewport commands are never batched, because BenchUp rejects them inside `run_batch` and requires them to be called on their own.

### Live-mode guard and feedback

The commands exist only in live mode. In File mode the key alerts with a hint to switch to Live mode and open the project, before calling the CLI. BenchUp also rejects framing when no modeling viewport is open (the start screen, a non-modeling workspace, or a hidden viewport); the plugin surfaces that error and hint with the standard failure badge.

A successful fit model or center origin shows a green badge and `showOk`. `fit_selection_view` can return `framed: false` with `reason: "no_selection_bounds"`; the key shows an amber **No sel.** state and alerts without moving the camera. Viewport keys create no undo entry, and their documentation is available by long press like every other action.

### Layout and documentation

The shipped profile places three configured Viewport keys on the Main page middle row, columns 0 to 2: Fit Model, Fit Selection, Center Origin. The rest of the middle row stays free for future camera keys if BenchUp exposes reset camera or standard views. No new profile page is added.

The action adds one manifest entry, one property-inspector section, one set of key and icon assets, one `docs/actions.md` section and site page, unit tests for mode parsing and tool mapping, and the three profile keys. ADR 0001 and ADR 0002 are amended to carve out the three framing actions from the broader camera and navigation exclusion; orbit, pan, zoom, reset camera, standard views, saved views, and render preview remain out of scope.

## Consequences

### Positive

- The deck gains the three framing actions BenchUp now exposes, including the selection-aware fit that pairs with the existing modeling keys.
- One action type with a mode setting keeps the manifest, icons, property inspector, and documentation small, matching Add Joint, Nudge, and Material Slot.
- The middle row gives framing a stable home without pushing history, validation, repetition, or fitting actions off the Main page.
- Viewport keys are camera-only and create no undo entries, so they fit cleanly alongside one-step modeling actions.

### Negative and tradeoffs

- Framing requires Live mode and BenchUp 0.8.1 or newer; File mode keys only alert.
- The key is not usable on the start screen or in non-modeling workspaces, because BenchUp has no viewport to frame there.
- `fit_selection_view` with an empty or non-geometric selection is a no-op with an amber state, not a useful result.
- The action covers framing only; a maker still uses the mouse or trackpad for orbit, pan, zoom, reset camera, and standard views.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Three separate action types (Fit Model, Fit Selection, Center Origin) | More discoverable in the action list, but three manifest entries, icon sets, and documentation pages for three zero-argument commands; one parameterized action matches the plugin's existing variant pattern. |
| Add a dedicated View page to the profile | Adds a fourth page and another Next/Previous hop for three keys while the Main page's middle row is free. Revisit if more camera commands arrive. |
| Expose framing as keyboard shortcuts instead of CLI/MCP tools | BenchUp has no assignable shortcuts for these actions, and OS automation is fragile across layouts and locales. |
| Add Reset camera and standard view presets at the same time | BenchUp's CLI and MCP do not expose those actions yet; only the three framing commands are available in 0.8.1. |
| Put viewport commands into a batch with selection or modeling calls | BenchUp rejects viewport actions inside `run_batch`; each framing call must stand alone. |
