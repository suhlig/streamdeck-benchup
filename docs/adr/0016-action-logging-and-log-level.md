# ADR 0016: Levelled action logging and console log level

- Status: Accepted
- Date: 2026-12-24
- Relates to: [ADR 0015](0015-local-error-console.md) (local error console)

## Context

The error console started with error capture only: every failure reached the in-memory history and the plugin log, while successful actions logged a handful of one-off `info` lines. Diagnosing a wrong selection, an unexpected joint role, a slow CLI call, or a key that did not repaint meant guessing without a record of key lifecycle events, settings changes, or BenchUp CLI activity. The SDK logger supports `error`, `warn`, `info`, `debug`, and `trace`, but the plugin fixed its level at `info` and offered no way to change it.

## Decision

Instrument the plugin with consistent severities and let the user change the level from the error console:

- `error` for failures already routed through `reportPluginError` and `failAction`/`paintFailure`, so the console history and log keep every failure.
- `warn` for recoverable anomalies: documentation or log opener failures, settings save/read failures, joint check warnings and reversed roles, material overflow, and connection or background refresh failures. Repeated identical polling failures log once at `warn` and stay at `debug` until the state changes.
- `info` for completed user actions and lifecycle milestones: undo, redo, check model, estimate, copy, nudge, distribute, grain, viewport, add/flip joint, material assignment, connection-state transitions, material load, error-console startup and log-level changes.
- `debug` for detail used while diagnosing: key appear/disappear and settings changes, key down, short press, and long press, resolved press parameters, selection counts, computed joint roles and distribution bounds, and every BenchUp CLI call with its tool name and duration.

The error console gains a **Log level** dropdown (`Error`, `Warn`, `Info`, `Debug`). `GET /api/state` reports the current level, and `POST /api/log-level` validates the level, applies it to `streamDeck.logger`, saves it as `logLevel` in the plugin's global settings, and returns the applied level. The route uses the same same-origin JSON POST checks as the other console actions, reads at most 4 KiB, and never overwrites global settings if the current settings could not be read. At startup the plugin applies `BENCHUP_LOG_LEVEL` (default `info`), then, after connecting, applies a saved `logLevel` if one exists.

Only `error`, `warn`, `info`, and `debug` are offered. The SDK logger clamps any level less severe than its minimum to `info`, and its normal minimum is `debug`, so `trace` could not be selected reliably without debug mode.

No credential is logged: token presence is reported as set or unset, and command arguments are never written.

## Consequences

### Positive

- A failure can be followed from the key press through selection counts, CLI timing, and BenchUp responses in one log.
- Recoverable problems and completed actions are distinguishable without reading raw debug noise at the default level.
- The level can be changed from the browser while the plugin runs and persists across restarts.
- Repeated status or material refresh failures no longer flood the console.

### Negative and tradeoffs

- `Debug` is verbose and can rotate the ten SDK log files faster.
- The in-memory error history still records only errors; debug and info lines live in the log tail and log file.
- The log-level choice is stored in global settings, so it follows the plugin installation rather than a Stream Deck profile.
- Instrumentation requires discipline: action code must avoid logging tokens or full command payloads.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Always log at `debug` | Too noisy in normal use and rotates the short log history faster. |
| Configure the level only through an environment variable | Requires editing the plugin launch environment and restarting; cannot be changed while diagnosing. |
| Add a log-level control to the property inspector | The inspector is per-action and split across action settings and global settings; the console is already the diagnostic surface. |
| Expose `trace` as well | The SDK logger clamps it to `info` outside debug mode, which would misreport the active level. |
| Keep failures at `warn` inside polling loops | A disconnected BenchUp would write a warning every ten seconds and hide other events. |
