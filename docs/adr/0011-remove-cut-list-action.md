# ADR 0011: Remove the Cut List action

- Status: Accepted
- Date: 2026-12-22
- Supersedes in part: [ADR 0002](0002-stream-deck-action-portfolio.md) (Cut List kept as an action, P2 export or copy, and Main-page Cut List key), [ADR 0005](0005-dedicated-joinery-page.md) (Main-page Cut List key)

## Context

ADR 0002 kept Cut List as a key while acknowledging that its key summary and plugin-log output were not sufficient for shop use, and put exporting or copying a usable cut list on the P2 roadmap. In use, a cut list is needed rarely enough that it can be read and exported from BenchUp's own menu when it is needed. A dedicated key adds an action type, image assets, documentation, and a profile key for a readout that is not part of the design-time making workflow.

## Decision

Remove the `it.uhlig.benchup.cut-list` action entirely. Delete the action implementation and its key and icon assets, remove it from plugin registration, the manifest and its description, the documentation, the static site action list, tests, and the shipped profile's Main page, and drop the P2 Cut List export or copy item. Cut lists remain available in BenchUp itself, and the deck has no Cut List key or replacement action.

The Main-page key at row 0, column 3 is removed, leaving that slot empty; Grain stays at row 0, column 4. Existing imported profiles that contain Cut List keys lose those keys and can place another action there or leave it empty.

## Consequences

### Positive

- The plugin exposes only actions used during modeling, validation, and the furniture-maker workflow; a rare reporting readout no longer takes a Main-page slot.
- No misleading key summary or unfinished export promise remains, and the manifest, documentation, site, and assets are smaller.

### Negative and tradeoffs

- A maker who wants a quick piece count or material area from the deck must open BenchUp or use the CLI instead.
- Imported profiles with a Cut List key lose that key; the Main page has an empty slot unless the user fills it.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Keep the Cut List summary key as is | It was already acknowledged as insufficient for shop use, and its one-line summary is rarely needed on the deck. |
| Add export or clipboard copy to the action | Expands the action with format, path, and platform details for a report that BenchUp's menu already provides. |
| Move Cut List to a reports page | Still carries an action type and assets for a rare readout; reporting stays in BenchUp. |
