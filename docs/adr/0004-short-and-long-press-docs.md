# ADR 0004: Short and long press gestures for action documentation

- Status: Accepted
- Date: 2026-12-19
- Amended by: ADR 0008 (long press fires when the hold threshold is reached)

## Context

The Stream Deck app and SDK do not expose a native long-press event for keys. A key action receives `keyDown` and `keyUp` events for each physical press, and the plugin decides what the pair means. The question arose whether a long press could open the documentation for the key being held.

The alternative of executing the action on key down and also opening docs when held would create surprising double behaviour: a press would mutate the model and then open a browser. A dedicated help key would consume another key on an already full 5×3 page.

## Decision

Implement short and long press detection inside the plugin using a shared base action for all key actions.

- Record the timestamp on `keyDown` per action instance.
- On `keyUp`, delete the timestamp and compare the elapsed duration with a 500 ms threshold.
- A press shorter than 500 ms runs the action's normal behaviour.
- A press of 500 ms or longer opens the action's documentation URL and does not execute the action.
- Clear pending press state on `willDisappear` so a removed or hidden key cannot leak a stale press.

Actions therefore execute on release rather than on press. The tiny release latency is invisible for CLI-backed operations and is the price for distinguishing the gesture without mutating before the user finishes holding. No timer or progress indicator is shown while holding; the threshold is not surfaced visually, only documented.

Documentation is stored as Markdown in `docs/actions.md` with one section heading per action. Each action has a fixed anchor (`#add-joint`, `#flip-joint`, `#copy`, `#nudge`, `#distribute`, `#grain`, `#material`, and the existing action anchors). A static site build publishes the README, the actions guide as an overview at `actions/index.html` with one page per action at `actions/<action>.html`, and the ADRs. The default document base URL is `https://suhlig.github.io/streamdeck-benchup/actions/`; the plugin appends `<action>.html` when the base ends with `/`, so each long press opens that action's own page. For a single-page override (including a local `file://` copy) it appends `#<action>` instead, preserving the anchor behaviour. Opening the URL uses `streamDeck.system.openUrl`.

## Consequences

### Positive

- Any key can explain itself without allocating a help key or a second click layer.
- One shared implementation covers existing and new actions and is unit-tested through the press classification helper.
- Documentation lies beside the code and can be edited without rebuilding the plugin bundle.

### Negative and tradeoffs

- Every action now responds on key release, a behaviour change from the original key-down handlers.
- A long press requires holding for half a second; there is no haptic or visual cue before the browser opens.
- The browser opens at the repository docs by default, so offline use needs a local docs URL in the global settings.
- The documentation line on the key cannot show which gesture is available; discoverability relies on the README, property inspector subtitle, and this record.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Execute on keyDown and open docs after a hold timer | The action would already have mutated the model before the user's hold was interpreted as a help request. |
| Use double press instead of long press | Accidental double presses are more likely while working quickly, and double press has no native event either; long press is calmer for help. |
| Dedicated Help key | Expensive on 15 keys and not discoverable per action. |
| Rely on the Stream Deck app's built-in action tooltip only | Tooltips are short and only visible in the editor, not during work; a full section with settings and recipes is more useful. |
