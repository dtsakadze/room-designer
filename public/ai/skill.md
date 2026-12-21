---
name: boardcut
description: Design wardrobes, closets and shelving in Boardcut (a browser app) for the user, by describing them as a spec instead of placing every board by hand.
---

# Boardcut skill

Boardcut is a browser app for designing wardrobes, closets and shelving in a flat front view. It works out every board, the cut list and the hardware. It runs only in the user's browser tab (no server, no account), and the page has a JavaScript API at `window.boardcut` for you.

All lengths are millimetres. x runs left to right, y up from the floor.

## How to work

1. Ask the user only what you need and can't sensibly assume: the space (width, height, depth) and what they want to store (long/short hanging, drawers, shelves, shoes). Suggest a layout if they don't know.
2. Write a spec (format below).
3. Build it:
   - **You can control a browser** (e.g. Claude in Chrome): open the Boardcut page the user gave you (or the page this skill was served from, without `/ai/skill.md`), and run JavaScript in it: `await boardcut.build(spec)`. Then take a screenshot to look at it.
   - **You can't**: give the user the spec as a JSON code block and tell them: in Boardcut, open **Build with AI** (in the sidebar), paste it into "Paste the design" and press **Build**.
4. Read the result. `ok: false` → fix what `errors` says and build again. `warnings` → fix them or tell the user why they're fine.
5. Tell the user in a line or two what you built. For changes, edit the spec and build again with `{ replace: true }`.

## API (`window.boardcut`)

Every call returns plain JSON. Mistakes come back as `{ ok: false, errors: [...] }`, never thrown.

| Call | Does |
|---|---|
| `await boardcut.build(spec)` | Builds the spec as a **new project** and opens it. Returns `{ ok, project, parts, warnings }`. |
| `await boardcut.build(spec, { replace: true })` | Builds over the **open** project, as one undo step. Use it for changes to a design you built. It replaces everything, including manual edits the user made since; if they did, use `setDesign` instead. |
| `boardcut.summary()` | Units and parts of the open project, short. |
| `boardcut.getDesign()` | The open project in full (save format, every part with its id). |
| `boardcut.setDesign(design)` | Replaces the open project with an edited copy of `getDesign()`. For changes a spec can't express (move one shelf, colours). One undo step. |
| `boardcut.check()` | Warnings for the open project: overlapping parts, shelves that sag, drawers that hit a door. |
| `boardcut.cutList()` | Boards to cut (`part`, `board`, `quantity`, `length`, `width`, `thickness`) and totals. |
| `boardcut.undo()` / `boardcut.redo()` | Same as the user pressing undo/redo. |

Never touch the user's other projects; `build` without `replace` always makes a new one.

## Spec format

```json
{
  "name": "Bedroom wardrobe",
  "units": [
    {
      "width": 2000, "height": 2200, "depth": 600,
      "plinth": 80,
      "doors": "hinged",
      "sections": [
        { "width": 700, "zones": [{ "type": "hanging" }, { "type": "shelves", "count": 0, "height": 300 }] },
        { "zones": [{ "type": "drawers", "count": 4 }, { "type": "shelves", "count": 2 }] },
        { "door": "single", "zones": [{ "type": "shelves", "count": 5 }] }
      ]
    }
  ]
}
```

**Design**: `name` (optional), `units` (one or more). Units stand side by side, left to right, touching, centred on the wall. A single unit object (with `sections`) on its own also works.

**Unit** (a carcass: two sides, top, bottom, back):
- `width`, `height`: outside, plinth included. Required.
- `depth`: outside, back included. Default 600 (wardrobe). Shelving: 300–400.
- `plinth`: height of the base under the unit. Default none. Usually 80–100.
- `doors`: `"none"` (default), `"hinged"` (a door per section) or `"sliding"` (one set across the unit).
- `slidingPanels`: 2, 3 or 4. Default picks by width.
- `sections`: bays left to right, with a divider between each two.

**Section**:
- `width`: inside width. Sections without a width share what's left equally. Sides and dividers are 18 mm each, so the inside widths of all sections add up to `unit width − 18 × (sections + 1)`.
- `zones`: bands **bottom to top**. Empty list = an open bay.
- `door` (hinged units only): `"auto"` (default: none over a section with drawers, single up to ~600 mm wide, double above), `"none"`, `"single"`, `"double"`.

**Zone** (a fixed shelf is put between each two zones):
- `{ "type": "drawers", "count": 4 }`: drawers stacked from the zone's bottom. Default height 200 per drawer, or set `height` for the whole stack.
- `{ "type": "hanging" }`: a hanging rod 100 mm below the top of the zone.
- `{ "type": "shelves", "count": 3 }`: adjustable shelves spaced evenly inside the zone. `count` 0 (default) = an open compartment.
- `height` (optional on all): the zone's free height. Zones without one share what's left. The inside height of a unit is `height − plinth − 36`, minus 18 per extra zone.

## Good sizes

- Long hanging (coats, dresses): 1500–1700 of zone height. Short hanging (shirts, jackets): 1000–1100. Double hanging = two hanging zones stacked (each ~1000).
- Hanging bays: 600 deep, 800–1000 wide. A hat shelf above a rod: a top zone of 250–350.
- Shelves: 250–350 apart for clothes, 300–400 for books. Keep shelf spans at or under ~700 mm (18 mm chipboard), or Boardcut warns they sag: split wide bays into more sections.
- Drawers: 150–250 high, in bays 400–900 wide. Keep drawers out from behind hinged doors (the `auto` door already does) unless the user wants internal drawers.
- Shoes: shelves 150–200 apart, 300–350 deep.
- Hinged doors: single up to ~600 wide, double above. Sliding doors suit units 1500+ wide where there's no room to swing a door.
- Leave the unit 20–50 mm under the ceiling so it can be tilted up into place.

## Example: build, then change

```js
const spec = { name: 'Hall closet', units: [{ width: 1200, height: 2100, depth: 400, doors: 'hinged', sections: [
  { zones: [{ type: 'shelves', count: 2, height: 400 }, { type: 'hanging' }] },
  { zones: [{ type: 'shelves', count: 5 }] },
] }] }
await boardcut.build(spec)
// User: "make it 1400 wide"
spec.units[0].width = 1400
await boardcut.build(spec, { replace: true })
```
