# ADR 0010: Project-driven Materials page

- Status: Accepted
- Date: 2026-12-20
- Supersedes in part: [ADR 0002](0002-stream-deck-action-portfolio.md) (Material action portfolio entry), [ADR 0003](0003-selection-aware-p1-actions.md) (Material action semantics), [ADR 0005](0005-dedicated-joinery-page.md) (Main-page Material key)
- Relates to: [ADR 0007](0007-grain-remembered-direction.md) (project-scoped memory)

## Context

The existing Material key applies one configured preset (stock material name or UUID, optional grain, optional tag) to the selection. That suits a fixed finishing preset, but assigning which stock a part is made from is a repeated, project-specific choice: the maker usually wants one key per material the project actually uses, not one hand-configured key or property-inspector edit per material.

The request is a separate Stream Deck page with a key for each material in use in the project. Pressing a key assigns that material to the selected components. Creating a new material and assigning it for the first time stays an interactive task in BenchUp: the deck does not ask for names or stock dimensions, and a stock material becomes a button only after it is in use on at least one board.

Stream Deck pages are static. A profile fixes which keys exist and where; the plugin cannot add or remove physical buttons at runtime, though it can repaint a key's face and handle its presses dynamically. The page therefore has to be a fixed rack of generic slot keys whose labels and targets are filled from the open project.

BenchUp's CLI provides what the page needs. `get_scene` returns every scene object with `material` as an `{id, name}` summary and returns the project's `stock_catalog` with ids, names, and dimensions. `set_material` accepts selected object ids plus a stock material UUID and is one undo step. The plugin's `SceneObject` type currently describes `material` as a string, which no longer matches the CLI payload.

## Decision

### Materials page and slot keys

The bundled `profiles/BenchUp.streamDeckProfile` gains a third page named **Materials**, after Main and Joinery. It holds thirteen Material Slot keys and one built-in navigation key, and leaves the lower-right key free for a potential next page:

| | | | | |
| --- | --- | --- | --- | --- |
| Slot 0 | Slot 1 | Slot 2 | Slot 3 | Slot 4 |
| Slot 5 | Slot 6 | Slot 7 | Slot 8 | Slot 9 |
| Joinery | Slot 10 | Slot 11 | Slot 12 | Free |

Each slot key is a new action type, **Material Slot** (`it.uhlig.benchup.material-slot`), with a per-key `slot` setting from 0 to 12. Slot numbers are zero-based and only an implementation detail of that setting; the property inspector and documentation can present them as plain slot numbers. Empty slots show an idle badge; filled slots show the material assigned to that slot. The action can also be placed manually on any key and its slot chosen in the property inspector.

The profile keeps the page order Main, Joinery, Materials and navigates between adjacent pages with Stream Deck's built-in **Next Page** and **Previous Page** actions. The existing lower-right **Joinery** key on Main (Next Page) and lower-left **Main** key on Joinery (Previous Page) stay. Joinery gains a **Materials** Next Page key in the empty lower-right slot at row 2, column 4, and the **Joinery** Previous Page key on Materials sits in the lower-left slot at row 2, column 0. Next Page and Previous Page depend on page order, so reordering pages in the Stream Deck app changes where the navigation keys lead.

The existing **Material** action and its Main-page key are retired. Once Material Slot covers material assignment automatically, the old action's only remaining value is a configured material + grain + tag preset, which does not justify a second material action and an unconfigured key in the shipped layout. Implementation removes `it.uhlig.benchup.material` from the manifest, plugin registration, source, property inspector, action documentation, static site action list, and the profile's Main page. Material Slot is a new action type whose binding is dynamic and project-driven, not configured text.

Retiring the action drops the combined material + grain + tag one-step preset and the tag key; grain remains on the Grain action, and tags stay in the BenchUp app. Users who configured Material keys in an imported profile lose those keys and can place Material Slot keys instead. The Main page's center slot becomes empty, and the Materials page is reached through Joinery.

### In-use materials

The page lists materials **in use**: distinct stock material ids referenced by at least one scene object's `material` summary. A material present in the stock catalog but not yet assigned to any board does not get a key. This encodes the agreed first-use rule: the maker creates the stock material and makes its first assignment interactively in BenchUp; once a board uses it, the material is eligible for a slot and the deck can assign it to further boards.

Names and dimensions come from `stock_catalog`, falling back to the material summary on the object. Binding and assignment use the material UUID, so two materials with the same name are distinct and there is no name lookup ambiguity. A key shows the material name, with thickness or stock dimensions as the secondary line where useful to tell similar names apart.

### Stable slots

Slot bindings are remembered per BenchUp project, like Grain's remembered direction. Global settings store the project identity (`project.file`, falling back to `project.name`) and a map of slot to material id. On each refresh the plugin reconciles the map with the project's in-use materials:

- A material still in use keeps its existing slot.
- A material no longer in use loses its slot.
- Newly in-use materials take the lowest-numbered free slots, ordered case-insensitively by material name with id as tie-breaker.
- When the project identity changes, the stored map resets for the new project.

Keeping slots stable matters because a new material appearing mid-project must not shift every existing button and invite a wrong assignment. Names are still read from the project on each refresh, so renaming a stock material updates the key label without moving the slot.

There are thirteen slots because one of the fifteen keys on the 5×3 page is needed for navigation and the lower-right key is kept free so a Next Page action can be added if a second Materials page is ever designed. A project with more than thirteen in-use materials shows the first thirteen; the overflow is logged and noted in the documentation. Pagination or a second Materials page is out of scope.

### Refresh and press behaviour

Material Slot keys share one scene snapshot rather than each key calling the CLI on appear. While at least one Material Slot key is visible, the action reads `get_scene` once when the page appears and refreshes every 10 seconds, repainting all visible slots from the snapshot. The timer stops when no Material Slot key is visible, so the plugin does not poll in the background. Settings changes repaint the affected key.

On a short press, the action resolves its slot to a material id and reads the current selection. It refuses an empty selection with the existing selection hint and refuses an empty slot with a hint to assign the material in BenchUp first. Otherwise it sends one `set_material` call for all selected object ids with the slot's material id, which is one undo step. A successful press shows the success badge and `showOk`; failures paint the standard red badge and `showAlert`. Long press continues to open the action's documentation.

### Implementation surface

The change adds the `it.uhlig.benchup.material-slot` action to the manifest, plugin registration, key-cap images, property inspector section, `docs/actions.md`, and the static site action list. It removes the `it.uhlig.benchup.material` action from the manifest, registration, source, property inspector, documentation, site action list, image assets, and the shipped profile's Main page. Pure helpers extract in-use materials from a scene summary and reconcile slot bindings, so slot ordering, stability, removal, project reset, and overflow are unit-tested without the CLI. `SceneObject.material` is widened to accept the CLI's `{id, name}` summary and, defensively, a string form.

## Consequences

### Positive

- A maker gets one key per material the project actually uses, with no per-key configuration for the shipped page.
- A new material assigned once in BenchUp appears in a free slot on a later refresh without disturbing existing buttons.
- Assignment from the deck is one press, one `set_material` call, and one undo step, and uses material UUIDs so duplicate names cannot mis-target.
- Polling happens only while the Materials page is visible, matching the bounded polling behaviour of Bridge Status without permanent background traffic.
- Only one material concept remains: Material Slot covers material assignment, and the manifest, property inspector, documentation, and shipped layout drop a duplicate static action that started unconfigured.

### Negative and tradeoffs

- The page is capped at thirteen materials; larger material sets need a future paging or layout design, for which the lower-right key is left free.
- Creating a stock material and making its very first assignment remains interactive in BenchUp; a newly created but unused stock material has no key.
- Slot bindings reset when the plugin switches to a different project and back, because the remembered map follows one project like Grain's state; this can reassign slots for a revisited project.
- A material that leaves use releases its slot, so if it returns later it may land in a different free slot.
- New in-use materials can take up to one refresh interval to appear while the page is already visible.
- Next Page and Previous Page navigation depends on page order; reordering pages in the Stream Deck app changes which page the navigation keys lead to.
- Manual placement of additional Material Slot keys can duplicate a slot unless the user picks an unused slot number.
- Existing profiles with configured Material keys lose those keys and need Material Slot replacements.
- The combined material + grain + tag preset is gone, and tags have no deck action; grain remains on its own key.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Reuse the existing Material action with one configured key per material | Requires editing the property inspector per project and key, goes stale when materials are renamed or removed, and does not produce a page automatically. |
| Map slots by alphabetical order on every refresh, with no remembered bindings | Simpler, but adding a material shifts existing buttons and risks assigning the wrong stock from muscle memory. |
| List every stock material in the project catalog, used or not | Shows materials that have never been assigned, bypasses the agreed interactive first assignment, and fills the page with unused entries. |
| Create stock materials or enter names and dimensions from the deck | The deck has no text or numeric entry flow suited to it; creation is a deliberate interactive step in BenchUp. |
| One action type per material | Materials are project data and unknown at build time; a single slot action with per-key slot number keeps the manifest small. |
| Keep the existing Material action and Main-page key alongside Material Slot | Leaves two material actions with overlapping purposes and an unconfigured key in the shipped layout; the combined material + grain + tag preset is too niche to justify that. |
| Extend the existing Material action with a slot mode | Mixes static preset text and grain/tag settings with dynamic project binding in one property inspector; a dedicated slot action is clearer and lets the configured Material action be retired. |
| Poll continuously from a plugin timer regardless of visibility | Adds background CLI traffic when the page is not in use; polling while the page is visible is enough for the material workflow. |
| Build the page with dynamically added Stream Deck keys | The Stream Deck profile format and SDK cannot create or remove key instances at runtime; keys must be placed in advance. |
