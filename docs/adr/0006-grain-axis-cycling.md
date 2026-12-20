# ADR 0006: Double-press cycling for the Grain axis

- Status: Superseded by ADR 0007
- Date: 2026-12-19
- Relates to: ADR 0004 (short and long press gestures)
- Superseded by: ADR 0007 (grain remembered direction)

## Context

The Grain key applies `set_grain` to the selected boards along a per-key axis. Changing axis meant opening the Stream Deck property inspector, and placing all three axes would spend three keys. A maker wants one Grain key that can cycle X → Y → Z.

The open question was whether Stream Deck exposes a double-click we could use to cycle the axis without applying grain, and when to use single versus double press. The plugin SDK exposes only `keyDown` and `keyUp` for keypad actions; there is no click-count or double-click event. The Stream Deck app's built-in Key Logic container can route single, double, and long presses to separate child actions, but wrapping Grain would split the action's persisted axis across container children, require profile container setup, and interfere with the plugin's own long-press documentation behaviour.

## Decision

All plugin key actions now detect an optional double press in `BenchUpKeyAction`. Actions that do not implement `onDoublePress` keep immediate short-press execution. Grain implements `onDoublePress`, so its short press is held for a 300 ms double-click window after key release:

- **Short press** applies the axis shown on the key.
- **Double press** advances the key's persisted `axis` setting through X → Y → Z → X without calling BenchUp.
- **Long press** still opens the action's documentation.

A second keyDown within the window cancels the pending short press and marks the gesture as a double press; the second keyUp then runs `onDoublePress`. A second key held long still opens documentation. Timers and press state are cleared on `willDisappear`.

The `axis` setting remains the key's current target, so the property inspector select continues to work and the displayed axis is what the next short press applies. Use a short press for shelves and tops (X), double press to move to Z for sides and legs, then short press again; use fixed separate keys only if a deck has room and the maker prefers no cycling state.

## Consequences

### Positive

- One Grain key can set any axis without creating wrong intermediate grain changes or extra undo steps.
- Cycling the displayed axis is discoverable and persists across restarts and page changes.
- Other actions keep immediate short-press behaviour and their existing tests.

### Negative and tradeoffs

- A Grain short press is delayed by a 300 ms double-click window; other actions are unaffected.
- Cycling lives in plugin gesture detection rather than a native Stream Deck double-click event, so the 300 ms threshold is a plugin convention.
- A triple press cycles once and then queues a single press; holding the second press long opens docs rather than cycling.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Native double-click event | The plugin SDK does not expose one; only `keyDown` and `keyUp` are available. |
| Built-in Key Logic container | Adds container setup to the profile and cannot share the Grain action's persisted axis across child actions cleanly. |
| Cycle axis on every single press | Applying intermediate axes creates unwanted changes and undo steps before reaching the wanted axis. |
| Three fixed keys (Grain X, Grain Y, Grain Z) | Uses three keys on a 5×3 deck and still needs the property inspector for a fourth axis. |
