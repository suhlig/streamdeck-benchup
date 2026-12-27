# BenchUp Stream Deck actions

This page is the long-form guide to the BenchUp Stream Deck plugin. The README gives the short version; this page explains the furniture-making workflow, every key, its settings, and the limits worth knowing.

## Through a furniture maker's eyes

A furniture maker uses BenchUp at two rhythms. When designing, the mouse and keyboard draw boards, type numbers, and move the camera. Between those edits are the repeated choices that make a piece furniture rather than a pile of boxes: which joint goes where, how a shelf enters a side, how far a rail sits back from a leg, how many copies of a shelf are needed, how they should be spaced, which way the grain runs, which stock a board comes from, and whether the model is still sound.

Those choices are what the Stream Deck replaces. Each key is a small, physical answer to a question you have already decided in your head. You select the two boards that meet and press **Shelf Groove** or **Dovetail**; you select one shelf and press **Copy**; you select the shelves and press **Distribute**; you press **Nudge Z −1** to bring a drawer front gap down to two millimetres; you press **Grain** on shelves for X, then press it repeatedly on a side to advance to Z and let the next sides inherit Z; you press **Check Model** to turn the key green, amber, or red. The deck is a joinery and repetition remote control with a health lamp, not a second place to draw.

The deck is also deliberate about what it leaves alone. It does not create boards from nothing, type dimensions, orbit, pan, or zoom the 3D view, or show a full cut-list table; the Viewport keys only frame the model or selection and center on the origin. Those other tasks belong to the editor, a keyboard, or an exported report. What remains on the deck is what a key press does better than a menu: one consistent decision, one undo step, immediate feedback.

**A bookcase.** Draw the carcass and one shelf. Select the shelf and press **Copy** as many times as you need shelves; each press is one copy and one undo step. Select all shelves and press **Distribute** with Z selected. The key finds the inner faces of the bottom and top boards and reports the resulting gap. Select a shelf and a side, press **Add Joint** with the shelf-groove preset, and read the key: green means the tongue-and-groove was added and the new model check is clean; amber **Flip A/B?** means the roles look reversed and **Flip Joint** corrects them in one press. Finally **Check Model** turns green; when a cut list is needed, BenchUp's own menu exports it.

**A table.** Select an apron and a leg, press the mortise-and-tenon key, and check the key. Tenon depth and the 5–10 mm setback are still geometry decisions made in the editor; **Nudge Y −5** handles the small correction quickly if the apron sits proud of the leg. **Half-lap** is available for frame corners, and **Grain** advanced to Z marks legs and sides so the cut list is right.

**A drawer.** Build one drawer box, select the side and front and press **Dovetail**. Select the box parts and copy them up by the front height plus the gap with a configured **Copy** key. Use **Nudge Z** keys to trim an inset front gap to two or three millimetres, and a **Material Slot** key on the Materials page to set the drawer's stock once that material is in use in the project. **Grain** before copying saves repeating it on every copy.

**A run of slats or dividers.** Set one board, give it a **Copy** key with the pitch as its offset, press it to repeat, then **Distribute** the run if the ends should be equalised. **Check Model** catches overlaps or missing joints introduced by the repetition.

**Quoting and review.** When the model is sound, **Estimate** answers the build-time question on the deck: how many boards and how many work hours. Cut lists are needed rarely enough that they stay in BenchUp's own menu and export rather than taking a key. Estimate is not a design-time key, which is why it lives off the main page in a secondary folder or page when you want it immediately available.

Production work follows the same order in miniature: add the joint, check it, repeat the part, space the parts, and keep the grain and material honest. The stream of small decisions is where the deck earns its place; everything else stays in the editor.

## Notes that apply to every key

Every key has two gestures. A short press (release before 500 ms) performs the action. A long press (hold for 500 ms) opens the documentation for that action in your default browser instead of running it; the documentation opens as soon as the hold threshold is reached, without waiting for release, and releasing the key afterwards does nothing. The docs base URL defaults to `https://suhlig.github.io/streamdeck-benchup/actions/`, so each action opens its own page (for example `actions/add-joint.html`); it can be changed in the plugin's global setting **Action docs URL**, including to a local `file://` single-page file where an `#anchor` is appended instead. Short actions still run on key release so a long press can be distinguished without running both behaviours.

A key that runs a change is one undo step in BenchUp, even when the action performs several CLI calls. If a press fails, the key shows a short error, alerts, and the full error with hint is written to the plugin log. Select the failed key in the Stream Deck app; the property inspector shows a **Last error** card with the full message and hint, and the **Latest plugin log** panel below the action settings shows the latest lines. Press the **Error Console** key to open the recent errors and log in your browser. See Troubleshooting below for the log paths. In live mode this follows BenchUp's normal rules: the project must be open with **Settings → Agent connection → Allow agent connection** enabled and the pairing token supplied through the environment.

Selection-aware keys read the current selection from BenchUp. Make the selection in the editor before pressing the key.

## Undo

Undoes the last BenchUp change. One press equals one change made in the app or one batch made by another key. No per-action settings. Long press opens this section.

## Redo

Redoes the last undone change. Kept as the partner of Undo on the main 5×3 page; if a page is tight, it is the natural action to move to a secondary page. No per-action settings. Long press opens this section.

## Check Model

Runs `check_model` and shows the result as a badge: green **OK** with the board count, amber **WARN** with the warning count, or red **ERR** with the error count. Passing also flashes the key's OK indicator; a failing check alerts. Full issue details are available in BenchUp's model check panel. No per-action settings. The key reflects the model at the moment it was pressed, so press it after a batch of changes; refreshing it automatically after deck edits and jumping to the first issue with `select` are planned follow-ups.

## Estimate

Runs `get_estimate` and shows board count and elapsed work time on the key, with the full result logged. Use it when quoting or planning finishing time, not during modeling. No per-action settings. It is not on the shipped 5×3 main page; place it in a reports folder or page when needed.

## Bridge Status

Shows whether the plugin can reach BenchUp in Live or File mode, with the project name, and cycles a refresh when pressed. It polls every 10 seconds while visible. No per-action settings. Connectivity is better read from a failed action's error alert than from a permanent key, so this action is not on the shipped main page; it remains useful on a setup page or while diagnosing the agent connection. Long press opens this section.

## Add Joint

Adds a wood joint between exactly two selected boards in one batch with a `check_model {"only_new":true}` validation pass. The key badge shows the configured joint short name and its result.

Settings:

- **Preset** — Shelf groove (`tongue_groove`), Mortise & tenon (`mortise_tenon`), Dovetail (`dovetail`), Finger joint (`finger`), Half-lap (`half_lap`), Rabbet (`rabbet`), Lamello / biscuit (`biscuit`), Domino / loose tenon (`domino`), Groove (`groove`), Groove and loose tongue (`loose_tongue`), or Custom.
- **Joint kind** — shown for Custom; chooses the CLI joint kind explicitly.
- **Swap A/B roles** — reverses the role guess when your assembly is unusual.
- **Overrides** (optional) — width ratio, height ratio, dovetail count, finger count, taper degrees, clearance mm, insert count, insert width mm, slot thickness mm, pocket depth per board mm, trim (`none`, `a`, or `b`), and kept end (`lower` or `upper`). Blank fields use the preset default.

Preset defaults follow BenchUp's woodworking recipes where they differ from the CLI defaults: mortise & tenon uses width ratio 0.33 and height ratio 0.75; dovetail uses four dovetails, width ratio 0.5, and 8° taper; finger uses four fingers; Lamello / biscuit uses a 30 mm insert width, 4 mm slot thickness, 10 mm pocket depth, and one insert; Domino / loose tenon uses a 20 mm insert width, 6 mm slot thickness, 20 mm pocket depth, and one insert; Groove and Groove and loose tongue use a 6 mm slot thickness and 10 mm pocket depth. Shelf groove and rabbet use BenchUp's defaults unless overridden.

Groove cuts only the receiving board B and leaves A flat; Groove and loose tongue cuts matching continuous grooves in both boards. The four pocket-based presets use BenchUp's `pocket_width_mm`, `pocket_thickness_mm`, `pocket_depth_mm`, and `pocket_count` joint parameters. BenchUp 0.8.1's CLI accepts the `biscuit`, `domino`, `groove`, and `loose_tongue` kinds in `add_joint` together with those pocket parameters (upstream issue #37); older CLIs reject them, so use BenchUp 0.8.1 or newer.

Role heuristic: the thinner board is assumed to be A, the one that enters the other (shelf into side, apron into leg, back into side, drawer side into front). Equal thickness falls back to the smaller-volume board. If the new-check result contains `joint_roles_reversed`, the key shows **Flip A/B?** in amber and alerts; press the **Flip Joint** key rather than undoing and re-adding.

The boards must overlap where they meet and be at the same group level. For traditional joints the overlap is the joint depth. For pocket-based presets (Lamello / biscuit, Domino / loose tenon, Groove, Groove and loose tongue), select the boards face to face and let the key prepare the seam: when they touch without overlapping, the action pushes out the entering board's touching end face by 0.1 mm in the same batch as `add_joint`, because BenchUp measures `pocket_depth_mm` from the middle of a shared overlap. If the boards are separated by a gap, the key alerts instead of bridging it. Selecting a joint, a dimension, or more than two boards produces an alert and a hint on the key.

## Flip Joint

Swaps the A and B roles of the selected joint, or of the joint whose two boards are both selected, keeping the joint's kind and settings and re-picking the orientation. Use it after **Add Joint** reports **Flip A/B?**, or independently when **Check Model** reports `joint_roles_reversed`. No per-action settings. Selection must be a joint or both boards joined by it; one board alone is not enough because it may carry several joints.

## Copy

Copies every selected object or component instance by a configured offset. One press batches all `create_copy` calls into one undo step. The key badge shows the compact offset (`+100 Z`).

Settings:

- **Offset X** — millimetres along width, default 0.
- **Offset Y** — millimetres along depth, default 0.
- **Offset Z** — millimetres along height, default 100 when no offset field is set.

Leave all three offset fields empty to use the default `[0, 0, 100]`. Once any offset field is filled, empty fields count as zero, so an X-only key copies horizontally. A zero offset is refused. Joints inside a copied group or component come along; joints to boards outside the copied object do not, which is BenchUp's copy behaviour. Use several keys with different offsets for different repeat pitches, or one key for a shelf pitch and another for a drawer-front pitch.

## Nudge

Moves every selected object by a signed distance along one axis, in one `move` call. Joints follow the boards.

Settings:

- **Axis** — X (width), Y (depth), or Z (height), default Z.
- **Distance** — signed millimetres, default −1.

Typical keys are Z −1 and Z +1 for drawer-front gaps, Y ±5 for rail setbacks, and X or Z for small fitting corrections. A zero distance is refused. Place as many Nudge keys as the page allows; each is independently configured.

## Distribute

Spaces selected boards evenly along one axis. Select at least two boards, then press the key. The badge shows the resulting gap in millimetres and the axis with the item count.

Settings:

- **Axis** — X, Y, or Z, default Z.
- **Mode** — equal gaps or equal centres, default equal gaps.
- **Ends** — leave a gap at each end, or flush with the ends, default leave a gap.
- **From / To** — optional millimetre bounds; leave both empty to auto-detect from the enclosing carcass.

With auto detection, the action looks at the nearest unselected boards below and above the selection along the chosen axis whose extents overlap the selection on the other two axes, then uses their inner faces as the bounds. For shelves inside a carcass that is the inside of the bottom and the inside of the top. If the surrounding boards cannot be found, the key alerts and asks for explicit From/To values. Selected boards are sorted by their centre along the axis before the call, so the selection order in the editor does not matter.

## Grain

Sets the grain direction of all selected boards along one axis, so cut lists, estimates, and downstream shop work see the correct orientation. Typical use: **Grain** at X for shelves, tops, and rails; then select a side and press Grain repeatedly to advance to Z for sides, legs, and stiles, so the next side inherits Z in one press.

Grain remembers the last used direction per BenchUp project and starts at X in a new project. Pressing Grain with a new selection applies the remembered direction to all selected boards. Pressing it again while the same selection is still selected advances the direction through X → Y → Z → X, applies it, and remembers the new direction for the next selection. An empty selection alerts and changes no state; a failed call leaves the remembered direction and last selection unchanged so a retry behaves the same. Restarting the plugin clears the last-selection memory, so the next press applies the remembered direction. Cycling on the same selection applies intermediate axes, so reaching Z from a fresh X state on the first side can take three presses and create intermediate grain changes on that board; subsequent sides get Z in one press.

There are no per-key settings. The key shows the remembered or just-applied direction. Long press opens this section when the hold threshold is reached.

## Viewport

Frames the open BenchUp modeling viewport in one press. Requires **Live** mode with a project open in BenchUp 0.8.1 or newer; in File mode the key alerts and changes nothing. These commands change only the active camera, leave the model, selection, and undo history untouched, and create no undo step.

Settings:

- **Framing** — Fit model (`fit_view`), Fit selection (`fit_selection_view`), or Center on origin (`center_view_on_origin`), default Fit model.

Fit model frames the whole model. Fit selection uses the designer's current selection and shows an amber **No sel.** state without moving the camera when there is nothing to frame. Center on origin moves the viewport target to `(0, 0, 0)` while keeping the current zoom and orientation. These commands are also available from the CLI as `benchup call --live fit_view`, `benchup call --live fit_selection_view`, and `benchup call --live center_view_on_origin`, and over live MCP under the same tool names. Long press opens this section.

## Material Slot

Assigns a stock material that is already in use in the open BenchUp project to all selected boards in one undo step. The shipped profile has a **Materials** page of thirteen Material Slot keys numbered `0` to `12`. Slot numbers are an implementation detail of the `slot` setting; the page fills each key with one material the project uses, and the lower-right key is left free for a future Next Page action.

Materials enter the page after their first use: create the stock material and assign it once interactively in BenchUp. The page lists distinct materials referenced by at least one scene object, showing each material's name from the stock catalog and its stock dimensions (thickness, or thickness × width × length) as the secondary line where the catalog provides them. A material that exists in the catalog but is not assigned to any board has no key yet.

Slot bindings are remembered per BenchUp project in global settings, keyed by `project.file` falling back to `project.name`. A material still in use keeps its slot; a material no longer in use loses it; newly in-use materials take the lowest-numbered free slots, ordered case-insensitively by material name with the material id as tie-breaker. Changing to another project resets the stored map. Renaming a stock material updates the key label on the next refresh without moving its slot. A project with more than thirteen in-use materials shows the first thirteen; the overflow is logged. Placed on additional keys manually, each key's **Slot** setting picks a slot from `0` to `12`; reusing a slot duplicates it.

While at least one Material Slot key is visible, the action reads `get_scene` once when the page appears and refreshes every 10 seconds, repainting all visible slots from the shared snapshot. The timer stops when no Material Slot key is visible, so there is no background polling. Settings changes repaint the affected key. An empty slot shows an idle badge and pressing it alerts with a hint to assign the material in BenchUp first. Pressing a filled slot with a selection calls `set_material` for all selected object ids in one undo step; an empty selection alerts. A successful press shows OK, and long press opens this section.

## Error Console

Opens this Stream Deck plugin's local error console in your default browser, served by the plugin on `127.0.0.1` while the plugin is running. The key shows the number of errors recorded since the plugin started, or **LOG** when there are none.

The console captures every plugin error-level message for the current plugin run, keeping the most recent 100 entries with context, message, hint, and timestamp. It also shows the latest plugin log tail, which remains the durable history across plugin restarts. Buttons on the page refresh the data, copy the log, copy an individual error, open the log file in your default text editor, or reveal its folder. Long press opens this section.

The **Log level** dropdown in the console toolbar switches between `Error`, `Warn`, `Info` (the default), and `Debug` and saves the choice in the plugin's global settings so it survives a restart. `Debug` adds key lifecycle events, settings changes, press parameters, selection counts, and BenchUp CLI calls with their duration; `Info` records completed actions and connection transitions; `Warn` keeps recoverable anomalies; `Error` keeps failures. Set `BENCHUP_LOG_LEVEL` to choose the initial level before any saved setting exists.

The console listens on `127.0.0.1` (default port `47616`; set `BENCHUP_ERROR_CONSOLE_PORT` to change it, and if the port is busy the plugin tries the next ten ports). Pressing the key again opens the console URL; closing the browser tab hides the UI until the key is pressed again.

## The shipped 5×3 profile

The repository includes `profiles/BenchUp.streamDeckProfile` with three pages, **Main**, **Joinery**, and **Materials**, so the joinery actions and project materials have pages of their own.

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

The lower-right **Joinery** key on the main page is Stream Deck's built-in **Next Page** action, and the lower-left **Main** key on the joinery page is **Previous Page**; the lower-right **Materials** key on the joinery page is another **Next Page**, and the lower-left **Joinery** key on the materials page is **Previous Page**. All four are retitled for clarity and need no plugin settings. The joinery page holds eight Add Joint presets and Flip Joint, while the main page keeps history, validation, repetition, fitting, viewport framing, and error-console actions. The main page's middle row holds three **Viewport** keys configured for Fit Model, Fit Selection, and Center Origin; they require Live mode. The right-edge **Error Console** key opens the local error console. The materials page holds thirteen project-driven Material Slot keys; its lower-right key is kept free so a Next Page action can be added if the page ever grows. Add the Half-lap or Rabbet presets, or Custom, to the joinery page in the Stream Deck app when needed.

The Grain key in the profile starts on X and remembers the last used direction; there is no per-key axis setting. Viewport keys use their `mode` setting (`fit-model`, `fit-selection`, or `center-origin`) and require Live mode. Material Slot keys use their `slot` setting from `0` to `12` and need no material configuration; their bindings follow the open project. Error Console has no per-key settings. Every action's per-key settings are editable in the Stream Deck property inspector. The profile is associated with `/Applications/BenchUp.app` and has its device UUID cleared for import on another deck.

## Troubleshooting

When a key fails, its short error and alert are only a summary: the full BenchUp error and hint are written to the plugin log. Select the failed BenchUp key in the Stream Deck app; the property inspector shows a **Last error** card with the full message and hint, plus **Show log** and **Open log file** buttons. Press the **Error Console** key to open the local browser console with recent errors and the log tail; the **Latest plugin log** panel below the action settings shows the most recent 40 lines, refreshes them, opens the log file in your default text editor, or reveals its folder. For a detailed trace of presses, settings, selections, and CLI calls, choose **Debug** in the console's **Log level** dropdown, or set `BENCHUP_LOG_LEVEL=debug` before starting the plugin.

The plugin log lives in the `logs` folder inside the installed plugin:

- macOS: `~/Library/Application Support/com.elgato.StreamDeck/Plugins/it.uhlig.benchup.sdPlugin/logs/`
- Windows: `%APPDATA%\Elgato\StreamDeck\Plugins\it.uhlig.benchup.sdPlugin\logs\`

The Stream Deck SDK logger rotates the files as `it.uhlig.benchup.0.log`, `it.uhlig.benchup.1.log`, and so on, keeping at most ten files; the lowest rotation number is the newest file. From a terminal on macOS you can read the latest lines directly:

```sh
tail -n 40 "$HOME/Library/Application Support/com.elgato.StreamDeck/Plugins/it.uhlig.benchup.sdPlugin/logs/it.uhlig.benchup.0.log"
```

Stream Deck's own application log and the plugin process output are in a separate place, `~/Library/Logs/ElgatoStreamDeck/` on macOS (`StreamDeck.log` and `it.uhlig.benchup0.log`). Those are useful when the plugin fails to start or the app itself reports an error; a failed key press is described in the plugin log.
