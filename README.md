# BenchUp Stream Deck Plugin

A Stream Deck plugin that controls [BenchUp](https://benchup.io) from a 5×3 Stream Deck using the BenchUp CLI. The published documentation lives at [suhlig.github.io/streamdeck-benchup](https://suhlig.github.io/streamdeck-benchup/).

## Install from a release

This is the regular installation path for using the plugin and the bundled layout on your own Stream Deck. You need the Stream Deck app (7.1 or newer), BenchUp installed on the same computer, and the `benchup` CLI available to the plugin.

1. Open the [latest GitHub release](https://github.com/suhlig/streamdeck-benchup/releases/latest) and download `it.uhlig.benchup.streamDeckPlugin` and `BenchUp.streamDeckProfile`.
2. With the Stream Deck app running, open or double-click `it.uhlig.benchup.streamDeckPlugin` and confirm the install or update. Stream Deck adds or updates the BenchUp plugin; restart Stream Deck if the app asks you to.
3. Open or double-click `BenchUp.streamDeckProfile`, or use **Profiles → Import** in the Stream Deck app. Choose your Stream Deck device if prompted. This adds the three-page BenchUp profile with the Main, Joinery, and Materials pages.
4. Click any BenchUp key in the Stream Deck app and expand **Connection & plugin settings** at the bottom of the property inspector. Leave the connection on **Live** for the project open in BenchUp, or choose **File** and enter your `.bup` project path.
5. For Live mode, open your project in BenchUp and turn on **Settings → Agent connection → Allow agent connection**. The plugin reads BenchUp's local pairing token automatically; paste the pairing token into **Agent pairing token** if it cannot find it. For File mode, make sure BenchUp 0.8.1 or newer is installed so it reloads the saved project file and supports the pocket-based joint presets.
6. If `benchup` is not on `PATH` or in one of the plugin's standard locations, enter its absolute path in **BenchUp binary**. Press **Check Model** or **Bridge Status** to verify the connection: Check Model turns green, amber, or red, and Bridge Status shows Live or File with the project name.

To update later, download the newer release and open the new `it.uhlig.benchup.streamDeckPlugin`; import the profile again only if you want the updated layout. The profile stores the per-key presets, while connection settings stay global and are not part of the profile. Long-press any BenchUp key on the deck to open its documentation.

## Through a furniture maker's eyes

A furniture maker uses BenchUp at two rhythms. The mouse and keyboard draw boards, type dimensions, and move the camera. Between those edits are the repeated choices that make a piece furniture: which joint goes where, how a shelf enters a side, how many copies of a shelf are needed, how they are spaced, how far a rail sits back from a leg, which way the grain runs, and whether the model is still sound.

Those choices are what the Stream Deck replaces. Select the two boards that meet and press **Shelf Groove** or **Dovetail**; select a shelf and press **Copy**; select the run and press **Distribute**; press **Nudge Z −1** to close a drawer gap; press **Grain** on shelves for X, then press it repeatedly on a side to advance to Z and let the next sides inherit Z; press **Check Model** to turn the key green, amber, or red. A bookcase becomes copy, distribute, groove, check. A table becomes mortise-and-tenon, flip if the roles look reversed, nudge the setback, check. A drawer becomes dovetail, copy by front height and gap, material and grain, check. The deck is a joinery and repetition remote control with a health lamp, not a second place to draw.

The long version of this workflow, every key, its settings, and the limitations worth knowing are in [docs/actions.md](docs/actions.md#through-a-furniture-makers-eyes).

## What is on the keypad

- **Undo** / **Redo** — step through BenchUp history; every key press is one undo step.
- **Check Model** — runs `check_model` and shows OK, warning count, or error count as a lamp on the key.
- **Add Joint** — adds a preset joint (shelf groove, mortise & tenon, dovetail, finger, half-lap, rabbet, Lamello / biscuit, Domino / loose tenon, groove, groove and loose tongue, or custom) to two selected boards and validates the new change in the same undo step.
- **Flip Joint** — swaps the A carrying board and B receiving board of the selected joint or the joint between two selected boards.
- **Copy** — duplicates selected boards, groups, or component instances by a configured offset in one undo step.
- **Distribute** — spaces selected shelves or slats evenly between the surrounding boards, with auto-detected inner bounds or explicit From/To.
- **Nudge** — moves the selection a configured signed distance along X, Y, or Z.
- **Grain** — remembers the last used direction, starting at X in a new project; a new selection gets that direction, and pressing again with the same selection advances X → Y → Z → X.
- **Viewport** — frames the open BenchUp modeling viewport: fit the model, fit the selection, or center on the origin. Live mode only; changes only the camera and creates no undo step.
- **Error Console** — opens a local web console with recent plugin errors, hints, the full log tail, copy/open-log buttons, and a **Log level** dropdown; the key shows the current error count.
- **Material Slot** — assigns a stock material in use in the open BenchUp project to the selection in one undo step; the Materials page fills thirteen slot keys from the project and remembers each material's slot.
- **Estimate** — summarizes board count and build time on the key and logs the full result.
- **Bridge Status** — shows Live/File connection state and project name, refreshing every 10 seconds.

**Long press any BenchUp key** (hold for 500 ms) to open that action's documentation instead of running it; the documentation opens as soon as the hold threshold is reached, without waiting for release. The docs base URL defaults to the published actions site at `https://suhlig.github.io/streamdeck-benchup/actions/`, so a long press opens the action's own page (for example `actions/add-joint.html`). The base can be changed under **Action docs URL**, including to a local `file://` single-page file, where the plugin falls back to appending the action's `#anchor`.

Estimate and Bridge Status remain in the plugin's action list for a reports or setup folder, but are not on the shipped pages.

## Included profile

`profiles/BenchUp.streamDeckProfile` contains 5×3 Main, Joinery, and Materials pages as a starting point.

Main page:

| | | | | |
| --- | --- | --- | --- | --- |
| Undo | Redo | Check Model | | Grain |
| Fit Model | Fit Selection | Center Origin | | Error Console |
| Copy | Distribute | Nudge Z −1 | Nudge Z +1 | Joinery |

Joinery page:

| | | | | |
| --- | --- | --- | --- | --- |
| Add Joint (Shelf groove) | Add Joint (Mortise & tenon) | Add Joint (Dovetail) | Add Joint (Finger) | Flip Joint |
| Add Joint (Lamello / biscuit) | Add Joint (Domino / loose tenon) | Add Joint (Groove) | Add Joint (Groove and loose tongue) | |
| Main | | | | Materials |

Materials page:

| | | | | |
| --- | --- | --- | --- | --- |
| Slot 0 | Slot 1 | Slot 2 | Slot 3 | Slot 4 |
| Slot 5 | Slot 6 | Slot 7 | Slot 8 | Slot 9 |
| Joinery | Slot 10 | Slot 11 | Slot 12 | |

The lower-right **Joinery** key on the main page uses Stream Deck's built-in **Next Page** action, the lower-left **Main** key on the joinery page uses **Previous Page**, the lower-right **Materials** key on the joinery page uses **Next Page**, and the lower-left **Joinery** key on the materials page uses **Previous Page**, all retitled for clarity. The main page's middle row holds three **Viewport** keys configured for Fit Model, Fit Selection, and Center Origin; they require Live mode. The right-edge **Error Console** key opens the local browser console with recent plugin errors and the log tail. The joinery page holds eight Add Joint presets and Flip Joint; Half-lap, Rabbet, and Custom remain available in the Add Joint property inspector. The materials page holds thirteen Material Slot keys numbered `0` to `12`; their labels and targets come from the materials in use in the open BenchUp project, with stable per-project slot bindings. The lower-right key on the materials page is left free so a Next Page action can be added if the page ever grows. The profile is associated with `/Applications/BenchUp.app` and clears the device UUID so it can be imported on another Stream Deck. Import it by double-clicking the file or using **Profiles → Import** in the Stream Deck app. The Grain key has no per-key axis setting; it starts on X and remembers the last direction used. Per-key presets are stored in the profile, while connection settings (mode, binary path, project path, token, bridge port, docs URL) and Material Slot bindings are global and are not part of the profile.

## Requirements

- Stream Deck 7.1 or newer with Node.js 24 support.
- Node.js 24 or newer for building the plugin (tested with Node 26).
- **BenchUp 0.8.1 or newer** for the full action set, including the pocket-based joint presets and live viewport framing; BenchUp 0.7.1+ is sufficient only for the narrower File mode reload behavior.
- The `benchup` CLI installed and on `PATH`, or configure its absolute path in the plugin settings.
- For live mode: BenchUp open with **Settings → Agent connection → Allow agent connection** enabled and the pairing token available. Viewport keys also need a modeling viewport open in BenchUp.

## Configure the plugin

Select any BenchUp action and open its property inspector. Per-action settings appear for the selected action; global connection settings are in the **Connection & plugin settings** panel.

- **Connection mode** — `Live` edits the project open in BenchUp through the local bridge; `File` edits the configured `.bup` file and relies on BenchUp 0.8.1+ to reload it.
- **BenchUp binary** — optional absolute path; when empty, the plugin checks `~/.cargo/bin/benchup`, `/usr/local/bin/benchup`, `/opt/homebrew/bin/benchup`, then `benchup` on `PATH`.
- **Project file** — used in file mode.
- **Agent pairing token** — used in live mode and passed to BenchUp through `BENCHUP_AGENT_TOKEN`, never as a command-line argument. When empty, the plugin reads BenchUp's local `agent-link.token` file (on macOS `~/Library/Application Support/BenchUp.BenchUp/agent-link.token`).
- **Bridge port** — optional, only needed if `BENCHUP_BRIDGE_PORT` was changed in BenchUp.
- **Action docs URL** — base URL opened by a long press; when it ends with `/`, the action's `<action>.html` page is appended, otherwise `#<action>` is appended to a single-page document.

## Troubleshooting

Every failed key press writes the full error and hint to the plugin log. Select the failed BenchUp key in the Stream Deck app; the property inspector shows a **Last error** card with the full message and hint, plus **Show log** and **Open log file** buttons. Press the **Error Console** key to open the local browser console with recent errors and the log tail; the **Latest plugin log** panel below the action settings shows the most recent 40 lines, refreshes them, opens the log file in your default text editor, or reveals its folder.

The plugin logs completed actions and connection changes at **Info** (the default), recoverable issues at **Warn**, and failures at **Error**. Choose **Debug** in the console's **Log level** dropdown to also record key lifecycle events, settings changes, press parameters, selection counts, and BenchUp CLI calls with their duration; the choice is saved in global settings. `BENCHUP_LOG_LEVEL` sets the initial level when no saved choice exists. The plugin never writes the agent pairing token to the log.

The plugin log files are also on disk, in the `logs` folder inside the installed plugin:

- macOS: `~/Library/Application Support/com.elgato.StreamDeck/Plugins/it.uhlig.benchup.sdPlugin/logs/`
- Windows: `%APPDATA%\Elgato\StreamDeck\Plugins\it.uhlig.benchup.sdPlugin\logs\`

Stream Deck's SDK logger rotates the files as `it.uhlig.benchup.0.log`, `.1.log`, and so on, keeping ten files; the lowest rotation number is the newest file. To read the latest log from a terminal on macOS:

```sh
tail -n 40 "$HOME/Library/Application Support/com.elgato.StreamDeck/Plugins/it.uhlig.benchup.sdPlugin/logs/it.uhlig.benchup.0.log"
```

Stream Deck's own application log and the plugin process output are separate, in `~/Library/Logs/ElgatoStreamDeck/` (`StreamDeck.log` and `it.uhlig.benchup0.log`).

## Build and test

```sh
npm install
npm run build
npm test
npm run validate
npm run pack
```

The build writes `it.uhlig.benchup.sdPlugin/bin/plugin.js`. The plugin manifest lives in `it.uhlig.benchup.sdPlugin/manifest.json`. The pack script writes the installable plugin to `dist/it.uhlig.benchup.streamDeckPlugin`.

## Releases

Publishing a GitHub release runs `.github/workflows/release.yml`. The workflow tests, builds, and validates the plugin, packs `it.uhlig.benchup.streamDeckPlugin`, and attaches it together with the layout `BenchUp.streamDeckProfile` to the release. The Pages workflow publishes the documentation site from the same release.

## Documentation site

The documentation is published to GitHub Pages at `https://suhlig.github.io/streamdeck-benchup/`: the home page is the general plugin guide, `actions/` is the action overview with a dedicated page per action (`actions/add-joint.html`, `actions/flip-joint.html`, and so on) used by long-press documentation, and the ADRs are listed under `adr/`.

Build the static site locally with:

```sh
npm run docs:build
```

The output is written to `_site/`. The workflow in `.github/workflows/pages.yml` builds and deploys the site when a GitHub release is published (and can also be run manually with **Run workflow**).

## Link to Stream Deck for development

```sh
npx streamdeck link it.uhlig.benchup.sdPlugin
npx streamdeck restart it.uhlig.benchup
```

For a watch build that restarts the plugin automatically:

```sh
npm run watch
```

## Architecture and decisions

- [ADR 0001](docs/adr/0001-benchup-stream-deck-plugin.md) — plugin over the BenchUp CLI, shared client, queues, batches, token handling.
- [ADR 0002](docs/adr/0002-stream-deck-action-portfolio.md) — furniture-maker value proposition, kept and removed actions, P1/P2 scope, 5×3 layout.
- [ADR 0003](docs/adr/0003-selection-aware-p1-actions.md) — selection handling, joint presets and roles, copy/nudge/distribute/material semantics, one-step batching.
- [ADR 0004](docs/adr/0004-short-and-long-press-docs.md) — keyDown/keyUp gesture timing in place of a native long press, docs links, release-time execution (amended by ADR 0008).
- [ADR 0005](docs/adr/0005-dedicated-joinery-page.md) — moving the joinery actions to a dedicated profile page reached with built-in page navigation.
- [ADR 0006](docs/adr/0006-grain-axis-cycling.md) — double-press Grain axis cycling and its 300 ms gesture window (superseded by ADR 0007).
- [ADR 0007](docs/adr/0007-grain-remembered-direction.md) — project-scoped remembered grain direction, new-selection assignment, and same-selection cycling.
- [ADR 0008](docs/adr/0008-long-press-at-threshold.md) — opening action documentation as soon as the long-press threshold is reached instead of on release.
- [ADR 0009](docs/adr/0009-pocket-based-joint-presets.md) — pocket-based joint presets and their parameters, defaults, and CLI dependency.
- [ADR 0010](docs/adr/0010-materials-page.md) — project-driven Materials page with stable material slots filled from materials in use.
- [ADR 0011](docs/adr/0011-remove-cut-list-action.md) — removing the Cut List action and its Main-page key.
- [ADR 0012](docs/adr/0012-property-inspector-plugin-log.md) — reading the latest plugin log in the property inspector and documenting the log locations.
- [ADR 0014](docs/adr/0014-last-error-in-property-inspector.md) — showing a structured last error card and moving the log panel out of connection settings.
- [ADR 0015](docs/adr/0015-local-error-console.md) — local web error console, error capture, and the dedicated errors key.
- [ADR 0016](docs/adr/0016-action-logging-and-log-level.md) — leveled action instrumentation and the console log-level control.
- [ADR 0013](docs/adr/0013-viewport-framing-keys.md) — live viewport framing keys (Fit model, Fit selection, Center on origin) and their Main-page layout.
- [docs/actions.md](docs/actions.md) — full furniture workflow, action reference, settings, and limits.
