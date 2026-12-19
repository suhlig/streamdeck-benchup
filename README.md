# BenchUp Stream Deck Plugin

A Stream Deck plugin that controls [BenchUp](https://benchup.io) from a Stream Deck using the BenchUp CLI. It supports live editing of the project open in BenchUp as well as file mode against a saved `.bup` project.

The architecture decision is recorded in [docs/adr/0001-benchup-stream-deck-plugin.md](docs/adr/0001-benchup-stream-deck-plugin.md).

## Requirements

- Stream Deck 7.1 or newer with Node.js 24 support.
- Node.js 24 or newer for building the plugin (tested with Node 26).
- The `benchup` CLI installed and on `PATH`, or configure its absolute path in the plugin settings.
- For live mode: BenchUp open with **Settings → Agent connection → Allow agent connection** enabled and the pairing token available.

## Actions in the MVP

- **Undo** / **Redo** — step through BenchUp history.
- **Check Model** — runs `check_model`; the key shows OK, warning count, or error count.
- **Cut List** — summarizes piece count and material area from `get_cut_list`; the full result is logged.
- **Estimate** — summarizes board count and build time from `get_estimate`; the full result is logged.
- **Bridge Status** — shows whether live or file mode is connected to BenchUp, with the project name; polls every 10 seconds.

## Included profile

`profiles/BenchUp.streamDeckProfile` contains the BenchUp 5×3 layout as a starting point:

- Row 1: Undo, Redo, Check Model, Cut List, Estimate
- Row 2: Bridge Status at column 2

The profile is associated with `/Applications/BenchUp.app` and clears the device UUID so it can be imported on another Stream Deck. Import it by double-clicking the file or using **Profiles → Import** in the Stream Deck app. The plugin's global settings (connection mode, project path, token, bridge port) are separate and are not part of the profile.

## Build and test

```sh
npm install
npm run build
npm test
npm run validate
```

The build writes `it.uhlig.benchup.sdPlugin/bin/plugin.js`. The plugin manifest lives in `it.uhlig.benchup.sdPlugin/manifest.json`.

## Link to Stream Deck for development

```sh
npx streamdeck link it.uhlig.benchup.sdPlugin
npx streamdeck restart it.uhlig.benchup
```

For a watch build that restarts the plugin automatically:

```sh
npm run watch
```

## Configure the plugin

Select any BenchUp action in Stream Deck and open its property inspector. The settings are global to the plugin:

- **Connection mode** — `Live` edits the project open in BenchUp through the local bridge; `File` edits the configured `.bup` file and relies on BenchUp 0.7.1+ to reload it.
- **BenchUp binary** — optional absolute path; when empty, the plugin checks `~/.cargo/bin/benchup`, `/usr/local/bin/benchup`, `/opt/homebrew/bin/benchup`, then `benchup` on `PATH`.
- **Project file** — used in file mode.
- **Agent pairing token** — used in live mode and passed to BenchUp through `BENCHUP_AGENT_TOKEN`, never as a command-line argument. When empty, the plugin reads BenchUp's local `agent-link.token` file (on macOS `~/Library/Application Support/BenchUp.BenchUp/agent-link.token`).
- **Bridge port** — optional, only needed if `BENCHUP_BRIDGE_PORT` was changed in BenchUp.

Live mode requires the token and a running BenchUp window with the agent connection enabled. The status key shows the active mode, project name, or a short error when disconnected.

## Next steps

The ADR lists the planned selection-aware follow-ups: joint presets, apply material/grain/tag, board presets, duplicate/repeat copy, distribute, nudge, and dial actions. Camera controls wait for BenchUp to expose camera commands or keyboard shortcuts.
