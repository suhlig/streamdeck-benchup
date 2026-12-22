# ADR 0005: Dedicated joinery page in the shipped profile

- Status: Accepted
- Date: 2026-12-19
- Supersedes in part: ADR 0002 (flat 15-key main-page layout)
- Amended by: [ADR 0009](0009-pocket-based-joint-presets.md) (joinery page layout)
- Amended by: [ADR 0010](0010-materials-page.md) (Main-page Material key removed)
- Amended by: [ADR 0011](0011-remove-cut-list-action.md) (Main-page Cut List key removed)

## Context

ADR 0002 shipped the BenchUp profile as one flat 5×3 page so a new user needed no folder or page setup. The page mixed history, validation, joinery, repetition, and fitting keys. The four Add Joint preset keys and Flip Joint form their own decision set: choose two boards, pick a joint, check the result, and flip roles if the joint reported them reversed. They also consumed the whole middle row, leaving no room on the main page for extra Nudge, Copy, Grain, or Material keys a maker may want.

Stream Deck profiles support multiple pages and ship built-in page navigation actions, so the joinery set can move to a dedicated page without folders or plugin changes.

## Decision

The bundled `profiles/BenchUp.streamDeckProfile` contains two pages named **Main** and **Joinery**.

Main page:

| | | | | |
| --- | --- | --- | --- | --- |
| Undo | Redo | Check Model | Cut List | Grain X |
| | | Material | | |
| Copy | Distribute | Nudge Z −1 | Nudge Z +1 | Joinery |

Joinery page:

| | | | | |
| --- | --- | --- | --- | --- |
| Add Joint (Shelf groove) | Add Joint (Mortise & tenon) | Add Joint (Dovetail) | Add Joint (Finger) | Flip Joint |
| | | | | |
| Main | | | | |

The **Joinery** key in the lower-right corner of the main page is Stream Deck's built-in `com.elgato.streamdeck.page.next` action with a custom title, and the **Main** key in the lower-left corner of the joinery page is `com.elgato.streamdeck.page.previous` with a custom title. Both keep their default icons and need no settings. The Material key sits in the center of the main page. The joinery actions keep their existing per-key presets and move to the top row of their own page. All BenchUp actions remain in the profile; no plugin manifest or action type changes.

## Consequences

### Positive

- The joinery presets and Flip Joint have a page where every key answers the same joint workflow.
- The main page keeps its familiar top row and bottom-row fitting keys, with page navigation in the lower corners and Material in the middle.
- A dedicated page places no new requirements on the plugin, the CLI, or the property inspector.

### Negative and tradeoffs

- Add Joint and Flip Joint now require one navigation press before use on hardware.
- The profile is no longer a single flat page, so documentation and screenshots must show both pages.
- Next Page and Previous Page depend on page order; reordering pages in the Stream Deck app would change where the navigation keys lead.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Keep all 15 keys on one flat page | Preserves zero navigation but keeps the joinery presets mixed with repetition and leaves no room for more fitting keys. |
| Use a folder instead of a page | A folder adds a back key with the same cost and hides the joinery keys behind a folder instead of keeping them laid out on a page. |
| Go to Page keys with fixed indices | Works, but the Next/Previous pair needs no settings and reads naturally as forward and back. |
| Plugin-owned joinery page action type | The plugin has no need to duplicate Stream Deck's built-in page navigation, and an extra action type would bloat the manifest. |
