# ADR 0008: Long press opens documentation when the hold threshold is reached

- Status: Accepted
- Date: 2026-12-20
- Amends: ADR 0004 (short and long press gestures)

## Context

ADR 0004 detects a long press by comparing the duration between `keyDown` and `keyUp` and opens the action documentation on release. The key has to be held for 500 ms and then released before the browser opens. That adds a visible delay after the gesture has already qualified as a long press, and while the key is still held there is no feedback that the long press has been recognised.

A short action still has to run on release: until the key is released the plugin cannot rule out a long press. But once the 500 ms threshold passes while the key is still held, the outcome is already known to be a long press, so there is no reason to wait for `keyUp` before opening the documentation.

## Decision

In `BenchUpKeyAction`, start a `LONG_PRESS_MS` (500 ms) timer on `keyDown` for each pressed key:

- A repeated `keyDown` for a key that is already held is ignored.
- When the timer fires while the key is still held, mark the press as long-press handled and open the action documentation immediately.
- On `keyUp`, cancel any pending timer and clear the held-key state. If the long press already fired, do nothing. Otherwise run the short action immediately on release.
- On `willDisappear`, cancel any pending timer and clear the held-key and long-press state so a hidden or removed key cannot open documentation later.
- The timer is unref'd, and a failure to open documentation is logged without affecting the key.

This replaces the duration comparison on `keyUp`. Short presses remain release-time by necessity; only the long-press documentation moves to the threshold.

## Consequences

### Positive

- Documentation opens as soon as the key has been held for 500 ms; the maker does not have to release first.
- A long press still suppresses the short action, so the same key press never both mutates the model and opens a browser.
- The change lives in the shared base action and applies to every key without action-specific code.
- Tests cover the threshold, early release, and cleanup when a key disappears.

### Negative and tradeoffs

- A press held past the threshold opens the browser while the key is still held; releasing afterwards does not undo that.
- The threshold window remains a plugin convention because Stream Deck exposes only `keyDown` and `keyUp`.
- Short actions still wait for release, so key actions keep the small release latency from ADR 0004.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Open documentation on release after measuring duration (ADR 0004) | Adds latency after the long press already qualified and gives no feedback while holding. |
| Execute the action on `keyDown` and open docs after a hold timer | The model would already have mutated before the hold was classified; ADR 0004 rejects this. |
| Dedicated help key | Consumes a key on the 5×3 deck and is not contextual to the action being held. |
