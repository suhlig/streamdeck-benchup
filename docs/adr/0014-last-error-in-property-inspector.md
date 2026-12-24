# ADR 0014: Show the last error in the property inspector

- Status: Accepted
- Date: 2026-12-24
- Supersedes in part: [ADR 0012](0012-property-inspector-plugin-log.md) (Latest plugin log placement inside Connection & plugin settings)

## Context

When a key fails, the key face shows only a short error and an alert. The full message with its hint is written to the plugin log. ADR 0012 added a **Latest plugin log** panel to the property inspector, but placed it inside **Connection & plugin settings**, which collapses when an action is selected. A user who sees the red ERR badge and selects the key still has to discover and expand that panel before seeing any details, and the raw log tail is not the easiest way to read a single failure.

## Decision

Show a **Last error** card at the top of the property inspector for every BenchUp action, outside the action-specific sections:

- The card shows the failing action context, the timestamp, the full error message, and the hint when one exists.
- It offers **Show log** to open and scroll to the log panel, and **Open log file** to launch the log file in the system editor.
- The plugin records a structured last error from its failure paths (`paintFailure`, `failAction`, and the Check Model catch path) in memory and exposes it through the `lastError` property-inspector command.
- The property inspector requests the last error when it opens and on Refresh. When a failure occurs while the inspector is open, the plugin pushes the updated last error to it.
- **Latest plugin log** moves out of **Connection & plugin settings** to its own top-level collapsible panel below the action sections, so the full log tail is available without expanding the connection settings.

The last error lives in plugin memory only; the log file remains the durable history across plugin restarts. The property inspector still needs the failed key selected, and no new Stream Deck action, key, or profile layout change is introduced.

## Consequences

### Positive

- Selecting a failed key immediately shows the full error and hint, without hunting through collapsed settings.
- The hint is shown as its own line instead of being buried in a raw log tail.
- The log panel is reachable from the error card and remains available independently of connection settings.
- No additional action type or key competes with the making workflow.

### Negative and tradeoffs

- The last error is lost when the plugin restarts; the log file still has the history.
- The property inspector shows the last failure for any action, not only the currently selected one; the context and timestamp make that clear.
- The card only records failures from actions that report through the shared failure helpers; model-check findings remain in BenchUp's own check panel.
- Opening the log file still relies on the platform editor and local file paths.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Keep the log panel inside Connection & plugin settings | It collapses when an action is selected, which hid the only error details behind a non-obvious step. |
| Add a dedicated Error Log key action | Adds an action type, assets, a docs page, and a key for a diagnostic task; selecting the failed key already opens the property inspector. |
| Auto-open the full log panel whenever an error exists | The full tail is noisy and takes space; the compact last-error card shows what failed and keeps the log one click away. |
| Show only the raw log tail | The tail mixes startup, info, and error lines; a structured message and hint is easier to read, while the log stays available for full context. |
| Persist the last error in global settings | Writes settings on every failure and can go stale across projects; plugin memory plus the log file is simpler. |
