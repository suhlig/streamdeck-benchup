# ADR 0015: Local error console

- Status: Accepted
- Date: 2026-12-24
- Relates to: [ADR 0012](0012-property-inspector-plugin-log.md) (plugin log), [ADR 0014](0014-last-error-in-property-inspector.md) (last-error card)

## Context

The property inspector can show the last error, but reaching it means selecting the failed key in the Stream Deck app and opening its inspector. A maker using the deck does not normally keep that inspector open. The plugin log file is durable but needs a text editor, and OS log viewers (Console.app, Event Viewer, journalctl) are administrator tools that require filtering and platform-specific emission.

The plugin already runs a local Node process. It can serve a small diagnostic page on `127.0.0.1` and open it in the user's default browser from a dedicated key without adding a platform-specific app or changing BenchUp.

## Decision

Add a local **Error Console** web UI served by the plugin on `127.0.0.1`:

- Default port `47616` (`BENCHUP_ERROR_CONSOLE_PORT` overrides it); if busy, try the next ten ports, then an ephemeral port. The server is started lazily when the Error Console key is pressed and stays available while the plugin runs.
- Routes:
  - `GET /` serves the self-contained HTML/CSS/JS page.
  - `GET /api/state` returns recent errors and the latest plugin log tail.
  - `POST /api/open-log` and `POST /api/reveal-log` use the existing OS launch helpers, accepting only same-origin JSON requests.
- The page polls `/api/state` every two seconds while open, shows recent errors newest first with context, timestamp, message, hint, and **Copy error**, and shows the plugin log tail with **Refresh**, **Copy log**, **Open log file**, and **Reveal folder**.
- Recent error history is in memory, capped at 100 entries for the plugin run. The plugin log file remains the durable history across restarts.
- Every `streamDeck.logger.error` call is captured by replacing the logger's error method at startup. Structured failures (`reportPluginError`) record context, message, and hint; direct logger errors are captured as raw `Plugin` entries. Future warning/info streams can use the same history with additional severity levels.
- Add one action type, **Error Console** (`it.uhlig.benchup.error-console`), with a key badge showing the current error count (or **LOG** when none). Its short press starts/reuses the server and opens the URL through `streamDeck.system.openUrl`; long press opens its documentation.
- Place the key on the shipped Main page at row 1, column 4, leaving row 1, column 3 free.

No BenchUp changes are required; the console works in both Live and File mode.

## Consequences

### Positive

- One press on the deck opens a readable error view with the information needed to diagnose a failed action.
- The same UI works on macOS and Windows and supports copy, log opening, and live refresh.
- All current error-level messages, plus any future direct logger errors, reach the console.
- The log file and property-inspector card remain valid fallback surfaces.

### Negative and tradeoffs

- The console is a browser tab, not a native window; pressing the key may open another tab.
- Recent error history resets when the plugin restarts; the log file keeps earlier errors.
- The local HTTP server adds a small localhost surface; it is bound to `127.0.0.1` with same-origin JSON checks for its actions and serves only diagnostic data.
- Searching, filtering, severity toggles, and per-entry log navigation are not in this first version.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| OS log destination (`logger`, Event Log, journald) | Viewers are noisy administrator tools requiring filters and platform-specific registration/emission, with no copy/open-log actions. |
| Native menu-bar or desktop window | Needs a separate platform app, packaging, signing, and lifecycle; too heavy for a diagnostic viewer. |
| BenchUp UI integration | Requires new BenchUp bridge/MCP APIs and only works in Live mode. |
| Browser app-mode window | Depends on Chrome/Edge being installed and their flags; default-browser tab works everywhere. |
