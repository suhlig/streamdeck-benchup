# ADR 0009: Pocket-based joint presets

- Status: Accepted
- Date: 2026-12-20
- Amends: ADR 0003 (Add Joint presets and overrides), ADR 0005 (joinery page layout)

## Context

BenchUp's core and app support ten joint kinds, shown as ten cards in Wood Joinery: mortise & tenon, half-lap, tongue and groove, rabbet, dovetail, finger, Lamello / biscuit, Domino / loose tenon, groove, and groove and loose tongue. The plugin's Add Joint action offered only the six traditional kinds (shelf groove, mortise & tenon, dovetail, finger, half-lap, rabbet, plus custom), so four joints from the app could not be configured on the deck.

The four missing kinds are pocket-based in BenchUp core: `biscuit`, `domino`, `groove`, and `loose_tongue`. They use pocket dimensions (`pocket_width`, `pocket_thickness`, `pocket_depth`, `pocket_count` in the document) instead of the width ratio, height ratio, finger, and dovetail fields. BenchUp's CLI tool schema in 0.7.6 still rejects those four kinds and has no pocket parameters (upstream issue #37), although the core and app already cut and display them.

## Decision

Extend the single Add Joint action and its property inspector with the four pocket-based kinds:

- **Lamello / biscuit** (`biscuit`): defaults to a 30 mm insert width, 4 mm slot thickness, 10 mm pocket depth per board, and one insert.
- **Domino / loose tenon** (`domino`): defaults to a 20 mm insert width, 6 mm slot thickness, 20 mm pocket depth per board, and one insert (a 6 × 40 mm Domino).
- **Groove** (`groove`): cuts a continuous groove in B and leaves A flat; defaults to 6 mm slot thickness and 10 mm pocket depth per board.
- **Groove and loose tongue** (`loose_tongue`): cuts matching continuous grooves in both boards; defaults to 6 mm slot thickness and 10 mm pocket depth per board.

The plugin sends pocket overrides as `pocket_width_mm`, `pocket_thickness_mm`, `pocket_depth_mm`, and `pocket_count` alongside the existing joint parameters. The property inspector shows insert count and insert width for biscuit and domino, and slot thickness and pocket depth for all four. Groove and Groove and loose tongue do not show an insert count or width because their matching groove spans the joint. All four remain available under Custom as explicit kinds.

The bundled profile's joinery page gains four keys on its second row for Lamello / biscuit, Domino / loose tenon, Groove, and Groove and loose tongue. Half-lap, Rabbet, and Custom stay available in the Add Joint settings and can be placed on the page when wanted.

The plugin validates and sends these settings without a local kind check, matching the other presets. Until BenchUp's CLI accepts the four kinds and pocket fields, pressing one of these keys reports BenchUp's invalid-kind error on the key and in the plugin log; the UI, presets, and profile are ready for the CLI change.

## Consequences

### Positive

- Every joint shown in BenchUp's Wood Joinery can be added from an Add Joint key without opening the app's joinery dialog.
- The pocket dimensions are configurable per key in millimetres, matching the app's Insert count, Insert width, Slot thickness, and Pocket depth per board fields.
- The profile exposes the four new kinds without removing any existing per-key setting or action type.

### Negative and tradeoffs

- The four pocket-based presets cannot be applied through BenchUp 0.7.6's `add_joint` until upstream issue #37 exposes the kinds and pocket parameters.
- The wire parameter names for pocket sizes are the plugin's millimetre-suffixed convention; they must match the names BenchUp adds to `benchup-tools`.
- The joinery page now has two rows of preset keys before the back key; the remaining Half-lap and Rabbet presets need manual placement if a maker wants all ten on the deck.

## Alternatives considered

| Alternative | Why not chosen |
| --- | --- |
| Keep only the six traditional presets | Leaves four BenchUp joint types unreachable from the deck and makes the plugin's list diverge from the app. |
| Patch `.bup` files directly for the four pocket kinds | Works only in file mode, bypasses BenchUp's CLI and live mode, and would not update the open app. |
| Separate action types per new joint | Repeats the existing single Add Joint action and its settings instead of extending its preset selector. |
| Model pocket joints with the existing tongue-and-groove kind | Produces different geometry; biscuit and domino pockets are rounded/lens-shaped and groove/loose tongue have their own semantics in BenchUp core. |
