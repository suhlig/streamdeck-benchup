# ADR 0001: Control BenchUp from a Stream Deck with a custom plugin over the BenchUp CLI

- Status: Accepted
- Date: 2026-12-19
- Superseded in part by: [ADR 0002](0002-stream-deck-action-portfolio.md), [ADR 0003](0003-selection-aware-p1-actions.md), [ADR 0004](0004-short-and-long-press-docs.md), [ADR 0013](0013-viewport-framing-keys.md)

## Context

The Stream Deck should provide tactile control over BenchUp during furniture modeling, validation, and reporting. The device itself is a USB display-plus-button peripheral; the Stream Deck companion app must run, and user functionality comes from plugins or built-in actions. A custom plugin can render dynamic key images, titles, and states, expose property inspectors, read the designer's selection, and support Stream Deck + / + XL dials and touch-strip feedback. The Stream Deck MCP server can create profiles and place actions and icons, but it is a configuration-time tool, not a runtime bridge for key presses.

BenchUp exposes the same modeling operations through its CLI and its MCP server. The CLI prints JSON, supports a `.bup` file or `--live` against the project open in the app through `benchup bridge` on `127.0.0.1`, supports `--batch` to make several calls one undo step, and provides `undo`, `redo`, and `render`. Measured against a temporary project, file-mode calls took roughly 4–14 ms, a two-call batch roughly 13 ms, and a key-sized render roughly 8 ms. Live mode adds a local WebSocket round-trip through the bridge.

Constraints and caveats that shape the design:

- Live mode requires BenchUp's Settings → Agent connection to be enabled, the pairing token in `BENCHUP_AGENT_TOKEN`, and only one BenchUp window can be connected to a bridge at a time.
- The CLI and MCP tools did not expose camera/viewport control when this decision was made, including zoom, fit, reset camera, or saved views. BenchUp 0.8.1 later added live-only framing commands (`fit_view`, `fit_selection_view`, `center_view_on_origin`) for the three framing actions, covered by [ADR 0013](0013-viewport-framing-keys.md); orbit, pan, zoom, reset camera, standard views, and saved views remain out of scope.
- Selection retrieval does not guarantee click order, which matters for asymmetric joints where `a` carries the tenon or tongue and `b` receives it.
- Every changing CLI call is its own undo step unless calls are combined in a batch.
- BenchUp's shared-project, view-only, and edit-lease rules apply to agent edits just as they do to the designer's edits.
- The Stream Deck app on macOS may not inherit the shell `PATH`, and secrets should not appear on command lines.

## Decision

Build a custom Stream Deck plugin in this repository using the official Stream Deck SDK in TypeScript/Node and use the BenchUp CLI as its backend.

1. **Plugin runtime:** register key and dial actions with the Stream Deck SDK so keys can show live state, alerts, dynamic key images, and configurable property inspectors. Use the Stream Deck MCP server only to provision the BenchUp profile and iterate on layout, icons, and titles.
2. **Backend integration:** wrap `benchup` CLI calls behind a shared client. Prefer `--live` when BenchUp is connected and a token is configured; fall back to file mode with a configured `.bup` path otherwise. Pass `BENCHUP_AGENT_TOKEN` through the environment, never as a command-line argument, and allow configuring the `benchup` binary path.
3. **Execution discipline:** serialize mutations through one queue, combine compound actions into one `benchup call --batch` so they form one undo step, cache scene and selection reads briefly, and poll or refresh selection state for dynamic key feedback. For dial actions, debounce ticks or stage a delta on the touch strip and commit on press so a gesture does not create dozens of undo entries.
4. **First action scope:** start with Undo, Redo, Check Model, Cut List, Estimate, and Bridge Status. Then add selection-aware actions: Add Joint with configurable presets, Flip Joint, Remove Joint, Material/Grain/Tag presets, Create Board Preset, Duplicate/Repeat Copy, Distribute, and Nudge. Use dials for nudge, rotate, and thickness.
5. **Not now:** do not make the plugin speak BenchUp MCP over stdio or talk directly to the bridge WebSocket. The public CLI already covers the tools, batches, and undo/redo; the MCP stdio protocol and bridge WebSocket protocol add process and protocol complexity for no initial user-facing benefit. Revisit a direct bridge client only if measured live-mode latency becomes a problem.
6. **Camera and navigation:** keep zoom, orbit, pan, reset-camera, and standard-view keys out of the initial scope until BenchUp exposes those operations through the CLI/bridge or assignable keyboard shortcuts. A Stream Deck plugin should not rely on fragile OS-level mouse or UI automation for core navigation. Only the three live framing actions added by [ADR 0013](0013-viewport-framing-keys.md) are in scope.

## Consequences

### Positive

- The plugin gets full Stream Deck UX: dynamic icons and titles, selection-aware actions, property inspectors, dial and touch-strip support, and native Stream Deck feedback.
- BenchUp's CLI is a stable, documented, fast interface with JSON errors and batch undo semantics, so most plugin logic is thin and testable without the Stream Deck app.
- File mode gives a usable fallback when the live agent connection or token is unavailable.
- The architecture leaves room for live camera commands later without changing the plugin's overall structure.

### Negative and tradeoffs

- Live mode depends on BenchUp's agent connection and token management in the Stream Deck app; token storage must be handled carefully.
- Spawning a CLI process per interaction is acceptable at measured latencies but not free; dial gestures and rapid presses need queuing, debouncing, or staging.
- Joint role assignment from an unordered selection needs a heuristic plus a Swap A/B setting and a Flip Joint key, or an explicit two-step selection workflow.
- Stream Deck keys and dials are not a natural fit for continuous 2D orbit/pan; a mouse, trackpad, or supported SpaceMouse remains better for camera navigation unless BenchUp adds camera commands.
- The plugin requires a Node/TypeScript build and `.streamDeckPlugin` packaging, unlike a no-code profile.

### Follow-up work

- Scaffold the plugin, shared CLI client, action manifest, and a test harness that uses temporary `.bup` projects.
- Document live-mode token setup and secure storage, plus file-mode project selection.
- Prototype key actions with Undo/Check/Cut List and a material or joint action to validate dynamic feedback and selection handling.
- Do not ship a render-preview key: the CLI renders only auto-fit standard views, not the BenchUp viewport camera, so it does not mirror what the designer sees and has no enduring value for the deck.
- BenchUp 0.8.1 added live CLI/bridge commands for Fit model, Fit selection, and Center on origin ([ADR 0013](0013-viewport-framing-keys.md)). Evaluate adding BenchUp keyboard shortcuts or CLI/bridge commands for Reset camera, standard views, and zoom steps so Stream Deck keys and dials can provide reliable navigation controls.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Built-in Stream Deck actions with shell scripts, Shortcuts, or third-party command plugins | Fast to spike, but actions are largely static, cannot read BenchUp's selection, cannot show rendered/live state cleanly, and lack dial/touch-strip support. |
| Plugin speaking BenchUp MCP over stdio | Same tools as the CLI, but requires managing an MCP child process and protocol inside the plugin; no benefit over the CLI for initial actions. |
| Plugin talking directly to `benchup bridge` WebSocket | Potentially lower latency, but relies on an internal WebSocket/HMAC protocol that is not the plugin-facing public interface and is more likely to change. |
| Using the Stream Deck MCP server at runtime | It is for configuring profiles and placing actions, not for handling key presses or modeling actions. |
| Relying only on BenchUp keyboard shortcuts or OS automation for camera control | BenchUp has no shortcuts for camera control, and OS automation is brittle across layouts and locales; framing uses the live CLI/MCP commands added in 0.8.1 ([ADR 0013](0013-viewport-framing-keys.md)). |
