# Decisions

Architecture and save format decisions, newest last, with the reason for each: how the code is structured, how data is stored, saved or loaded, and how the app is built and served. Ordinary features, fixes and refactors don't get an entry. When a decision is reversed, add a new entry rather than deleting the old one. Older entries also cover design choices, from before this was narrowed on 2026-10-11.

Entry format: **title** (date), then *Decision* and *Why*, and *Instead of* when alternatives were weighed.

## Product and platform

**Browser-only, local-first, open source** (2026-09-23)
*Decision*: the app runs entirely in the browser with no server. Projects live in the browser's storage and in files the user saves. It can be self-hosted as a static site.
*Why*: nothing to run or pay for, works offline, and people keep their own data. A backend with accounts and paid features may come later, so storage sits behind the `ProjectStorage` interface for a cloud version to plug in.

**Static build with relative paths** (2026-09-25)
*Decision*: `base: './'` in `vite.config.ts`.
*Why*: the same build works at a domain root or in a sub-folder (e.g. a GitHub Pages project site).

## Drawing and editing

**Design in a flat 2D front view** (2026-09-23)
*Decision*: parts are placed and resized in a 2D front view drawn with plain SVG. Other views (left, right, top, back, 3D) are for looking only; editing stays in the front view.
*Why*: wardrobes are designed mostly from the front, and 2D editing is precise and simple. An earlier 3D-first version was dropped.

**Millimetres everywhere, y up from the floor** (2026-09-23)
*Decision*: all sizes are mm; x = 0 is the middle of the drawing, y counts up from the floor. SVG's downward y is converted only in `src/canvas/view.ts`.
*Why*: matches how furniture is measured, with one place for the flip.

**Board thickness is a project setting** (2026-09-25)
*Decision*: body and back thickness are set per project; each part kind knows which of its dimensions is the thickness (`BOARD`), and `normalizePiece` applies it on every change.
*Why*: real panels come from sheets of one thickness, and changing it once updates every panel.

**No front-to-back position yet: everything sits against the back** (2026-09-25)
*Decision*: parts store no z position. `depthStart` places them flush against the back panel; the plinth sits at the front (recessed 50 mm), and front rails at the front edge.
*Why*: keeps editing 2D. Chosen over storing z (which needs a save format change) or front-flush placement. Revisit when parts need to be pulled forward (e.g. drawers flush with the front).

**Boxes own their panels** (2026-09-25)
*Decision*: a box has an outside size and a joint choice (top and bottom between or on the sides); its panels are ordinary parts tagged `boxId`, rebuilt from the box on every change. Selecting, moving, duplicating or deleting any panel acts on the whole box. "Separate panels" turns it back into loose parts.
*Why*: resizing a carcass should resize all its panels, while the cut list, views and clash check keep working on plain parts.

**Undo keeps design snapshots** (2026-09-24)
*Decision*: each design change pushes the previous pieces, boxes and thickness onto a history stack (200 steps). Drags and typing in a field are grouped into one step (`beginBatch` / `endBatch`). Selection, view and the new-part settings aren't in history.
*Why*: simple and reliable with immutable state; grouping keeps undo useful.

**Views show hidden parts** (2026-09-25)
*Decision*: in each view, the panel that covers the unit (back panel from the front or back, sides from the side, top and bottom from above) is drawn see-through and underneath the rest. Clicking a selected part again selects the one beneath it, and the Parts list reaches every part.
*Why*: otherwise covered parts couldn't be seen or selected.

**3D preview with three.js, loaded on demand** (2026-09-25)
*Decision*: a view-only 3D view using three.js, split into its own chunk that loads when the view is first opened.
*Why*: correct overlaps and smooth orbiting, without making the app slower to start. Chosen over a hand-made SVG projection.

**Selecting several parts** (2026-09-25)
*Decision*: dragging empty space pans the view. ⌘/Ctrl + drag draws a selection rectangle (it can start over a part), ⌘/Ctrl-click adds or removes one part, ⌘/Ctrl+A selects all.
*Why*: panning is the common action. An earlier version made plain drag select, and the user preferred panning.

**Colours** (2026-09-25)
*Decision*: each part can have its own colour, shown as-is on the canvas; without one it keeps the standard wood look. "Reset" removes a part's own colour. The project's "New parts" colour only applies to parts added afterwards, not existing ones. A box's panels are coloured together.
*Why*: chosen by the user over a project colour that recolours everything live. The two pickers are kept apart (the part's at the top of Selected, the new-parts one next to the add buttons) after the user mixed them up.

**Shelf-pin hole line postponed** (2026-09-25)
*Decision*: adjustable shelves move freely. Snapping to a 32 mm hole line was built and removed.
*Why*: the holes weren't visible in the front view, their positions were guessed from the floor, and nothing used them yet. Revisit with hardware and drilling plans, tied to the real side panels.

**Wardrobes on two or three walls** (2026-09-28)
*Decision*: a project has a room: the back wall is always used, and a left and/or right wall can be switched on (L- or U-shape), with the room's inside width and depth. Each part and box stores its wall (`wall`, absent = back). Each wall is edited on its own in the usual front view, with x = 0 the middle of that wall; a wall switch appears above the drawing only when there's more than one wall. The front view shows the walls at both ends and faint outlines of the parts on the neighbouring walls that come within this wall's unit depth, and the gap lines measure to both. Top and 3D show the whole room; the side and back views show the current wall's unit. Parts are placed in room coordinates through `roomBox` (walls only turn by right angles), each wall's unit gets its own `depthStart`, and clashes are checked across walls, so units that collide in a corner turn red. Switching a wall off deletes its parts after an inline warning, as one undoable step. The cut list covers every wall together.
*Why*: closets are often built round two or three walls, and the app should stay as simple as it was for a single unit: editing one wall at a time keeps the 2D editing unchanged, and a one-wall project shows no new controls on the canvas. The room size says where the corners are, so the walls can be drawn and the runs placed correctly in Top and 3D.
*Instead of*: one long unfolded front view with every wall side by side (moving parts across corners, gap lines and placing new parts all get more complicated), joining the runs where their parts end without a room size (a U's two sides would only be as far apart as the back run is wide), and keeping or moving the parts of a wall that's switched off (hidden parts would still be in the cut list). Corner units, a door wall and other room shapes are left for later.

**Hinged doors as a part** (2026-09-28)
*Decision*: a door is an ordinary part (`kind: 'door'`), a board of body thickness facing forward, sized and moved like any other. Options: `double` (two leaves meeting in the middle with a 3 mm gap, each hinged on its outer side), `hinge` (a single door's side, left by default) and `inset` (overlay by default). Parts still have no z, so `depthStart` places a door like the plinth and front rails: overlay just in front of its wall's unit, inset flush inside it. That makes an inset door sized over the carcass clash, and shows doors in the right place in the side, top and 3D views. Doors are see-through in the front and back views and in 3D, and don't count as neighbours in other parts' gap lines, so the inside stays visible and editable. In the front view they're drawn over everything else (they're nearest), and clicking goes down the stack from the front: the door, then the parts inside, then the back panel, then round to the door again. The front view draws the usual V pointing at the hinges. A double door is cut as two leaves.
*Why*: the smallest change that fits the model: no new store, no z yet, and the size stays in the person's hands, since how much a door overlaps or how big its gaps are varies by hinge.
*Instead of*: doors owned by a box and sized from it automatically (would tie doors to boxes, while many units are built from loose panels), and an open/closed state (nothing to design with it yet). Hinges and handles in a hardware list are left for later.

**Drawers built from boards, on runners** (2026-09-28)
*Decision*: a drawer stays one part, the space it fills: as wide as its opening, as high as its front, and as deep as it may go, front included. Its boards are worked out from that (`drawerParts`), not stored: a front of the full size, and behind it a box narrower by a 13 mm runner gap each side, 30 mm lower than the front, as long as the longest standard runner (250–700 mm in 50 mm steps) that fits behind the front. The sides stand on a bottom of back-panel board and the back fits between them. The parts go into the cut list and 3D. In the cut list they're grouped under their drawer, after the unit's boards, one group per drawer design (identical boards, whatever the runner type), so it's clear what builds a drawer; the panel also gets a Hardware list with a pair of runners per drawer, by type and length. A drawer's `extension` (standard or full) is recorded for the hardware list; it doesn't change the sizes. Drawers now sit with their front flush with the front of their wall's unit (they used to stand against the back).
*Why*: the drawer as its opening is how it's sized on the drawing, and every size that follows from it is a rule of thumb that holds for common side-mounted runners, so deriving the boards keeps them right as the drawer is resized, with nothing to keep in sync. A drawer's front belongs at the front.
*Instead of*: storing the boards as pieces owned by the drawer like a box's panels (a second copy of the same information, rebuilt on every change, for no gain while the boards aren't edited one by one), and exact gaps per runner brand (varies; a setting can come later). Overlay drawer fronts, undermount runners and handles are left for later.

**Cut list in sections** (2026-09-28)
*Decision*: the cut list is split into sections with headings: Panels (sides, tops and bottoms, back panels, plinths, rails), Shelves and dividers, Doors, then one group per drawer design. Within a section, parts of a kind stay together in a fixed order (sides before tops, a drawer's front, sides, back, bottom), biggest first. Every board kind must belong to a section (a test checks it).
*Why*: a list sorted by thickness then size mixed kinds together, so checking it against the design meant hunting for each part. Grouped like the design is built, it reads in the order you'd check it.
*Instead of*: the previous order, thickest boards first then biggest (useful for planning sheets, which matters less than checking the list while there's no sheet layout yet).

**Overlay drawer fronts and front gaps** (2026-09-28)
*Decision*: a drawer's front is inset (the default, as before) or overlay (`overlay`). An inset drawer is sized to its opening; an overlay drawer is sized to its front, which covers the unit's edges, and the box is worked out for an opening a body board's thickness smaller all round. An overlay front stands in front of the unit, like an overlay door. Every front is 1.5 mm smaller than its space on each edge, so two fronts side by side or stacked leave the usual 3 mm between them. The clash check now tests a drawer's real boards (and a double door's leaves) rather than the whole space, since an overlay drawer's space reaches over the side panels without its box touching them.
*Why*: drawers next to overlay doors have to line up with them, and fronts that fill their space exactly would rub. Sizing an overlay drawer by its front matches how you'd line it up with the doors.
*Instead of*: working out each overlay front's reach from the boards around it (overlapping neighbours, rails, shelves: fragile for little gain; the one-board rule errs towards a slightly smaller box between stacked drawers), a gap setting (a fixed 3 mm is the common reveal; a setting can come later), and separate false fronts on a box front.

**Hiding doors is a view setting** (2026-09-28)
*Decision*: a Hide doors / Show doors button (only when the design has doors) takes doors out of every view, 2D and 3D, so they can't be clicked and the inside can be edited directly. It's a personal preference in localStorage (`room-designer:show-doors`), like the units, not part of the project or undo. Hidden doors stay in the cut list, the Parts list and the clash check. Hiding lets go of selected doors, so nothing unseen can be deleted or nudged; selecting a door from the Parts list shows doors again.
*Why*: with doors drawn on top, every edit behind one took an extra click, and a drag grabbed the door. Drawer fronts don't need it: nothing sits behind a drawer but the back panel.
*Instead of*: a per-door "open" state saved in the project (nothing to design with it), and hiding doors only in the front view (3D gets just as cluttered).

**Door swings in the top view, checked in a room** (2026-09-28)
*Decision*: the top view draws each door leaf swung open to 110° (`DOOR_OPEN_ANGLE`, what concealed hinges usually allow) from its hinge on the door's front face, with a dashed arc for the floor it sweeps (`lib/swing.ts`, in room coordinates, so doors on side walls swing across the room). A double door's leaves each turn on their outer side. In a room with side walls, each swing is checked against the room's back and side walls (the front of the room is open) and against parts and door swings on the other walls where their heights overlap; a swing that hits something is red, and the door's panel names what it hits. Doors on the same wall aren't checked against each other, nor are rooms with one wall. Framing the top view includes the swings; a selected door's swing is blue, hidden doors have none (but are still checked).
*Why*: the front view already shows the hinge side; what it can't show is the floor a door needs and whether it runs into something, which in an L- or U-shaped room is the classic corner mistake. Past 90° a door swings back behind its hinge side, which is exactly where it meets a wall or the next unit, so the check uses the full 110°.
*Instead of*: a 90° arc (the drawing convention, but it hides the corner problems), checking neighbouring doors on the same wall (doors hinged on one panel from both sides meet past square when both are fully open, as designed; flagging it would be noise), checking a one-wall design against a room size that doesn't mean anything there, and hinge marks in the side and back views.

**Hanging rods in the hardware list** (2026-09-28)
*Decision*: hanging rods go in the cut list's Hardware section, by diameter and length (the length to cut a stock rod to), identical rods counted together, each with two end supports (listed by diameter). Hardware rows are one list of item kinds (`runners`, `rod`, `rod-supports`), runners first.
*Why*: a rod is bought and cut to length, not cut from board, but it's still on the shopping list; leaving it out with a note meant working it out by hand.
*Instead of*: listing rods with the boards (they have no board thickness, and the columns don't fit), and stock rod lengths (vary by shop; the cut length is what's needed).

**Boards for fronts and drawer boxes, and board names** (2026-09-29)
*Decision*: a project has four boards instead of two: body (carcass, shelves, dividers, plinths, rails), back (back panels, drawer bottoms), fronts (doors, drawer fronts) and drawer boxes (drawer sides and backs). Each has a thickness every part of it follows (`BOARD` and `drawerParts` say which board a part is cut from) and an optional name, shown in the cut list's Board column instead of the role. Both are part of the design: saved, and undone like any change. An overlay drawer still reaches over the carcass by a body board's thickness, and stands out in front of it by its front's thickness.
*Why*: fronts are often a different material and thickness from the carcass (lacquered or veneered MDF), and drawer boxes thinner (12–16 mm), so a single body board made the cut list wrong or vague for common builds, and drawer boxes the wrong size when their sides are thinner.
*Instead of*: a board per part kind (too many settings for what people actually vary), a material library shared across projects (worth it later, with prices or sheet sizes), and a per-part material choice (fights "thickness belongs to the project").

**Grain direction and edge banding** (2026-10-03)
*Decision*: both are worked out from the part's kind, and can be changed per part. Banding (`autoBands`, `src/lib/edges.ts`): the front edge of sides, tops, shelves, dividers and front rails; every edge of a door and a drawer front; the top edge of drawer sides and backs; nothing on backs, plinths, back rails and drawer bottoms. Grain (`autoGrain`) runs along the part as it stands: up and down on sides, dividers, backs and doors, left to right on tops, shelves, plinths, rails and drawer fronts. A part's own choice is stored as `bands` (its banded edges, named by the way they face: front, back, top, bottom, left, right) and `grain` (the dimension the grain runs along), and only when it differs from the usual, so untouched parts follow better defaults later. Whether a board has a grain at all is a project setting per board (`grainedBoards`). On a board with grain the cut list's Length is the size along the grain, as shops read it; on others it stays the longer size. The cut list counts banded edges along the length and along the width, shows them as a small sketch, and adds up the banding per board. A box's panels can have their own banding and grain, kept through rebuilds and copies like their colour; a drawer's banding is fixed, but its front's grain can turn. Sizes stay finished sizes (banding thickness isn't taken off).
*Why*: most parts need the same banding and grain, so making people set every part would be busywork and easy to get wrong, but real builds have exceptions (a visible top end, open shelving, horizontal-grain doors). Plain boards (white melamine) have no grain, and forcing length along an arbitrary direction there would stop the shop turning parts to save board.
*Instead of*: setting everything by hand per part, a fixed rule with no overrides, grain on every board, and taking banding thickness off the cut sizes (shops differ on whether they want finished or pre-banding sizes; finished is the safer default to state).

**Board and edge banding colours** (2026-10-04)
*Decision*: each board has an optional colour (`boardColors`) and each board's edge banding one (`edgeColors`; not the back board, which isn't banded), set under Settings → Boards and saved with the design (format v8), undone like any change. A part's face shows its own colour, else its board's (a drawer as its front; in 3D a drawer's box parts their own boards), else the standard look (`faceColor`). A board seen edge-on shows its banding colour when the edge facing the viewer is banded and its board has one, even over a part's own colour; otherwise the part's own colour, or its board's colour darkened like the standard cut-edge look (`edgeOnColor`). In 3D the banded faces of each box get the banding colour (`boxFaces` works out which face is which edge on each wall). The project list's thumbnails use them too. Print and export drawings stay black and white. The New parts colour stays: it gives new parts their own colour, which wins over the board's.
*Why*: carcass and fronts are usually different materials, and setting a colour once per board follows every part, including ones added later; per-part colours needed every door recoloured by hand. Banding is often a contrasting colour, and seeing it helps judge the look.
*Instead of*: only per-part colours (no way to follow a board), and removing the New parts colour (still useful for one-off parts; may be revisited now that boards have colours).

**Measure tool** (2026-10-04)
*Decision*: a Measure toggle (button next to Export view, and M) puts a transparent layer over the flat view, so left clicks pick points instead of selecting or dragging (right-drag still pans, the wheel still zooms). Two clicks measure; the line follows the cursor in between. Points catch on the nearest corner or edge middle of a shown part within 10 screen pixels, or else on the nearest point of an edge (`lib/measure.ts`); Alt places them freely. The reading is the distance, plus the horizontal and vertical parts for a slanted line, in the chosen units. One measurement at a time, kept with the view and wall it was taken in, never saved or undone. Escape clears it, then turns the tool off.
*Why*: checking a distance (a gap between a drawer and a door, a reach across a bay) otherwise meant subtracting coordinates by hand.
*Instead of*: measuring with a modifier-drag in the normal mode (clashes with moving parts and the selection rectangle), and keeping many measurements (clutter; can come later).

**Snapping to the middle while dragging** (2026-10-04)
*Decision*: dragging a single loose part in the front view snaps it to the middle of its space on each axis when it comes within 8 screen pixels of it (`snapToMiddle`): the space between its nearest neighbours either side, as the gap lines measure them (`neighbourGaps`, so the floor counts below and the room's walls and corner parts count too). While snapped, the two equal gaps are drawn dashed with an "=" each. Adjustable shelves then still go to the nearest pin hole, and the guides only show if that's the middle. Box panels (which move their box), multi-selection drags, arrow keys and typed numbers don't snap.
*Why*: centring a divider or shelf is one of the most common placements, and doing it by hand meant working out the gap and typing a number.
*Instead of*: snapping to every other part's edges and centres (more snapping than wanted with many parts), and a modifier key to turn snapping on (harder to discover; moving further away lets go anyway).

**Released changelog sections are frozen, and tested** (2026-10-04)
*Decision*: a release's section of CHANGELOG.md never changes after it's tagged; later changes to its features get new lines under Unreleased. `changelog.test.ts` checks it: for every `v*.*.*` tag, the section at that tag must equal the one in the file now (skipped without git or tags; tags from before the changelog are ignored). The Release Action checks out the full history so it has the tags.
*Why*: a released section is what that version shipped and showed in "What's new" and on its GitHub release; one was edited by mistake (the Esc line of 1.5.0, after the release happened between two changes), and a rule alone didn't stop it.
*Instead of*: only a rule in AGENTS.md (relies on remembering), and storing a checksum per release (needs updating by the release script, and says less than a diff).

**Exporting the current view as SVG or PNG** (2026-10-04)
*Decision*: an Export view menu next to Fit view (not in 3D) saves the view on screen as the clean drawing printing uses (`PrintDrawing`: outlines, dimensions, no colours, grid or handles), with a caption naming the project, the view (and wall) and the units. It's drawn at 1:10, rendered off-screen and read back as markup (`canvas/exportView.tsx`); SVG is saved as is, PNG is that SVG drawn on white at three times screen size. Files are named after the project and view, e.g. "Main project front.svg".
*Why*: a drawing to drop into a message, a document or a drawing program; the print drawing was already the clean version of each view.
*Instead of*: exporting the screen as it looks (UI marks, colours and zoom in the picture), and the 3D view (needs the renderer to keep its image; left for later).

**CSV export of the cut list and hardware** (2026-10-04)
*Decision*: the Cut list panel has Download CSV buttons for the cut list and the hardware list, two separate files named after the project. The cut list has a row per row of the panel: section (or drawer group), part, quantity, length, width and thickness in the chosen units (named in the headings), board name, whether the grain runs along the length, and how many edges along the length and along the width are banded. Hardware has item, quantity and unit (pairs for runners, pcs otherwise), worded as in the panel (`describeHardware`). Comma-separated, CRLF, with a UTF-8 byte order mark so Excel shows ⌀ and ° (`lib/csv.ts`).
*Why*: board shops and cutting optimisers take parts lists as CSV, and a spreadsheet is the usual place to price and order hardware.
*Instead of*: one combined file (the two lists have different columns, and optimisers want parts only), always exporting mm (the units setting is what people read everywhere else), and an optimiser's own format (each one differs; CSV imports into all of them).

**Printing drawings and the cut list** (2026-10-04)
*Decision*: File → Print… (and ⌘P, which works even in text fields, since the browser would otherwise print the screen) opens a dialog to choose the drawings and/or the cut list and A4 or A3 landscape (remembered in `room-designer:print-paper`), and Lines only, which drops the light shading of faces and cut edges from the drawings (remembered in `room-designer:print-lines-only`). Printing renders print-only pages into `document.body` (outside `#root`, which print CSS hides), sets `@page` to the paper, calls `window.print()`, and removes them on `afterprint`. Drawings: front and side (from the left) of each wall's unit, then the top of the whole room, each on its own page at the largest standard scale that fits (1:1 to 1:500) with 22 mm left round it for dimensions. They show overall width and height, and from the front the clear openings between sides and dividers and the clear heights inside each (`lib/drawing.ts`; gaps under 20 mm unlabelled); doors are dashed so the inside shows. Each page has a title block (project, view, scale, units, date). The cut list prints the same tables as the panel (`CutListTables`).
*Why*: the workshop and board shop work from paper or a PDF; the browser's print and Save as PDF cover both without a PDF library.
*Instead of*: generating PDFs in the app (a large dependency for what print already does), printing the screen as it is (zoom, selection and UI on the page), and dimensioning every board (cluttered; the cut list has every part's size).

**Carcass fixings and handles in the hardware list** (2026-10-04)
*Decision*: the Hardware list also counts carcass screws, back panel fixings and handles (`fixings.ts`). Carcass screws: wherever a top, bottom or rail meets a side or divider on the same wall (end against face, or face against end, within 1 mm), 3 screws, or 2 when the shallower board is under 300 mm deep (rails). Back fixings: one nail or screw per 150 mm of each back panel's edge, rounded up. Handles: one per door leaf and per drawer, except push-to-open drawers and doors or drawers whose handle was taken off (`noHandle`, a checkbox in the Selected panel).
*Why*: these are on every shopping list for a build, and they follow from the design, so working them out saves counting by hand. Handle-less fronts are common (push-to-open, routed grips), hence the opt-out.
*Instead of*: listing screw sizes (depend on the board and the brand), counting joints for loose parts placed by eye with gaps (a part that doesn't touch isn't fixed), and a handle type choice (left for later).

**Soft-close and push-to-open drawer runners** (2026-10-04)
*Decision*: each drawer chooses how its runners close: ordinary (the default, stored as nothing), soft-close or push-to-open (`close`). It doesn't change the drawer's boards; the Hardware list counts runner pairs of each kind apart, after the extension type.
*Why*: runners are bought by this, and push-to-open is how handle-less fronts work, so it belongs on the shopping list.
*Instead of*: a project-wide setting (kitchens and wardrobes often mix them), and load ratings, left for later.

**Hinges** (2026-10-04)
*Decision*: doors are hung on cup hinges, counted per leaf by height (2 up to 900 mm, 3 up to 1600, 4 up to 2000, 5 above) in the Hardware list, by kind: fit, opening angle and soft-close. The fit is worked out, not chosen: inset for an inset door, half overlay when another overlay leaf on the same wall and height is hinged on the same panel from the other side (hinged edges less than a body board apart), full overlay otherwise. Each door can have wide-angle hinges (155° or 170°; 110° is standard) and soft-close ones; the angle also sets how far its swing is drawn and checked in the top view.
*Why*: hinges are bought by these, and how many a door needs follows from its height, so working them out saves a step and a mistake; the fit follows from where the door is, which the design already says. Wide-angle hinges are the usual fix for a door that hits a wall in a corner.
*Instead of*: choosing the hinge fit per door (easy to get wrong when doors share a panel), and a project-wide angle or soft-close (doors in one wardrobe often differ, e.g. the corner one).

**Fit between sides** (2026-10-04)
*Decision*: loose shelves, tops/bottoms, plinths, rails, drawers and rods get a Fit between sides button that sets their X and width to the gap between the nearest side panel or divider on each side of their middle, on their wall, that reaches their height (`fitBetweenSides`). Face to face, except an overlay drawer, which runs across both panels (its front covers their edges). Disabled, with a reason, when there's no panel on one side or the part already fits.
*Why*: sides often end up at odd positions (18 mm boards on a 10 mm grid), so getting a part to fit exactly meant working out and typing numbers like -1182 and 1211 by hand.
*Instead of*: snapping parts' ends to nearby panel faces while dragging (harder to get right with many panels, and still not exact when the drag stops short).

**Adjustable shelves on shelf-pin holes** (2026-10-03)
*Decision*: an adjustable shelf (one not ticked Fixed) sits on a hole of the side or divider it rests on (the one its left end meets, or its right end if there's none on the left, within 20 mm): holes are every `holePitch` mm (a project setting, 32 by default) up from that panel's bottom edge, from one pitch up to one pitch below its top, and the shelf's underside sits on the hole. With no panel next to it, holes count up from the floor. It snaps whenever the shelf itself is written (added, moved, resized, duplicated, made adjustable) and every adjustable shelf re-snaps when the spacing changes; moving only a side doesn't move the shelves, and opening a project doesn't move anything, so older projects look the same until a shelf is touched. Arrow keys move an adjustable shelf one hole at a time. The front view draws a tick at each hole on the faces adjustable shelves rest on; the left and right views, which show those faces, draw the holes as dots in two columns 37 mm in from the front and back edges (the usual System 32 setback; one column in the middle of a panel under 111 mm deep). The Hardware list counts four pins per adjustable shelf. The spacing is part of the design (saved, undone).
*Why*: a shelf on pins can only go where holes are drilled, so a free height would give a design that can't be built; 32 mm ("System 32") is what most hinges, drills and pre-drilled panels use. Fixed shelves are screwed and stay free, so any height is still possible.
*Instead of*: snapping only while dragging (typed heights would still miss holes), holes counted from the floor everywhere (wrong when a unit stands on a plinth or isn't on the floor), drawing holes on every side (clutter on sides with no adjustable shelves), and re-snapping every shelf on every change (moving a side would shift shelves unexpectedly).

## Data and storage

**Projects in IndexedDB** (2026-09-24)
*Decision*: projects are stored in IndexedDB, not localStorage; autosave writes half a second after a change and immediately when the tab is hidden or closed, starting the write in the same turn so it survives the page closing.
*Why*: localStorage is small (~5 MB) and blocks the page on every write.

**Multiple projects** (2026-09-24)
*Decision*: one record per project, the last-open one remembered. The single design saved before projects existed is migrated to "My first project" in one transaction.
*Why*: several designs per browser, without losing earlier work.

**JSON project files** (2026-09-24)
*Decision*: "Save to file" writes the same JSON as the autosave, named after the project. "Open file…" opens it as a new project rather than replacing the open one.
*Why*: readable, easy to debug, and one format to maintain.

**Save format v3: the room** (2026-09-28)
*Decision*: `FORMAT_VERSION` 3 adds a required `room` (`left`, `right`, `width`, `depth`) and an optional `wall` on parts and boxes. Converter 2→3 adds a one-wall room (2400 × 1800 mm). `validate` switches on any wall that has parts, so no part can be hidden.
*Why*: the room is part of the design. Every older save stood on the back wall alone, which is exactly what absent `wall` and a one-wall room mean.

**Save format v4: doors** (2026-09-28)
*Decision*: `FORMAT_VERSION` 4 adds the `door` kind and its optional `double`, `hinge` and `inset` fields. Converter 3→4 only changes the version.
*Why*: the new fields are optional, but an older app drops parts of a kind it doesn't know, so a save with doors opened there would lose them. With the bump, an older app refuses it as "newer" instead.
Drawers' `extension` and `overlay` were added to v4 too (2026-09-28): v4 hadn't been released or pushed yet, so no save or app outside this machine knows v4 without it.

**Save format v5: fronts and drawer-box boards, board names** (2026-09-29)
*Decision*: `FORMAT_VERSION` 5 adds `front` and `drawer` to `thickness`, and an optional `boardNames`. Converter 4→5 sets both new thicknesses to the save's body thickness; `validate` falls back to the body thickness too, and keeps only known boards' names, trimmed to 60 characters.
*Why*: fronts and drawer boxes were cut from the body board, so starting them at its thickness opens every older project into exactly the same design. A version bump because an older app would drop the new thicknesses and names.

**Save format v6: grain and edge banding** (2026-10-03)
*Decision*: `FORMAT_VERSION` 6 adds an optional `grainedBoards` (boards with a grain) and parts' optional `bands` and `grain`. Converter 5→6 only changes the version: absent, each means the usual banding and no grain, which is what older saves had. `validate` keeps only known boards and edge names, and `normalizePiece` drops edges and grain a part can't have, and any that match the usual.
*Why*: an older app would drop the new fields silently, so a project opened there would lose its banding and grain; with the bump it refuses the save as "newer" instead.
`holePitch` (the shelf-pin hole spacing, always present from v6 on; converter 5→6 sets 32) was added to v6 too (2026-10-03): v6 hadn't been released yet, so no save outside this machine knows v6 without it. Reversed on 2026-10-04: v6 was already live, so `holePitch` moved to v7.

**Save format v7: shelf-pin holes and hinges** (2026-10-04)
*Decision*: `FORMAT_VERSION` 7 adds `holePitch` (converter 6→7 sets 32), doors' optional `openAngle` and `softClose`, drawers' optional `close` (soft-close or push-to-open runners) and doors' and drawers' optional `noHandle` (both added 2026-10-04 before v7 was pushed). This replaces adding `holePitch` to v6 (see the v6 entry): v6 had already gone live on boardcut.app (it deploys on every push to `main`), so saves without `holePitch` exist in v6, and its converter and sample are back to exactly what was pushed.
*Why*: a version that's live is frozen like a released one; an older app would drop the new fields, so they need a version of their own.

**Versioned save format with converters** (2026-09-25)
*Decision*: every save has a `formatVersion`; older saves are upgraded one step at a time by converters, newer ones are refused, and a project that can't be read is never opened (so autosave can't overwrite it). Details in [save-format.md](save-format.md).
*Why*: files and autosaves must keep opening after the app changes, and data must never be lost to a version mismatch.

## Engineering

**Unit tests for all logic, no browser tests** (2026-09-29)
*Decision*: every lib module, both stores and the canvas's pure helpers (views, handles, coordinates) have Vitest tests, run in Node with no extra libraries: small stand-ins for `localStorage` and page events (`src/test/browser.ts`), and an in-memory `ProjectStorage` in place of IndexedDB for the projects store. React components and the IndexedDB code itself aren't unit-tested.
*Why*: changes kept touching shared logic (boards, drawers, the save format, undo), and the store and geometry were barely covered, so a regression could slip through unnoticed. Testing through the `ProjectStorage` interface covers autosave and project switching without a fake database.
*Instead of*: Playwright browser tests (a new dependency, declined for now), and jsdom with Testing Library for components (more dependencies, for code that's mostly layout).

**Tests with Vitest** (2026-09-25)
*Decision*: Vitest as a dev dependency (`pnpm test`), starting with fixture tests for the save format.
*Why*: correctness of old saves can't rest on one-off scripts. Replaced the earlier "no test framework" rule.

**Store selectors return existing state** (2026-09-25)
*Decision*: zustand selectors never build new arrays or objects; filter in render instead.
*Why*: a selector returning a new array on every read re-rendered forever and blanked the app.

**Ask the browser to keep the projects** (2026-09-25)
*Decision*: after the first successful autosave in a session, the app asks the browser for persistent storage (`navigator.storage.persist()`). The Project section reminds people to save a file as a backup, and warns when the browser declined.
*Why*: browsers may clear site data when disk space runs low (Safari after about a week without a visit), which would silently delete projects. Asked after a save rather than on page load because Firefox shows a permission prompt, and asking before anything's been made is pushy.

**Opening a file asks: new project or replace** (2026-09-25)
*Decision*: after a file is picked, a dialog offers "Open as a new project" (the default, nothing is lost) or "Replace <current project>", which overwrites the open project's design as one undoable step and keeps its name. Replaces the 2026-09-24 behaviour of always opening as a new project.
*Why*: warn before work is overwritten, while still allowing a file to update the project you're in.

**Copy and paste between projects** (2026-09-25)
*Decision*: ⌘/Ctrl+C copies the selected parts (whole boxes if any panel is selected); ⌘/Ctrl+V pastes them to the right of everything in the open project, keeping their layout and colours, taking that project's board thickness, as one undo step. The copy is stored in localStorage as a project save, so it survives switching projects and reloading, reaches other tabs, and is checked and upgraded on paste like a file.
*Why*: reuse parts across projects. The system clipboard wasn't used because reading it needs a browser permission prompt.

**Shortcuts panel** (2026-09-25)
*Decision*: a Shortcuts button (bottom right) lists every keyboard and mouse shortcut; buttons keep showing their own shortcut. The long sidebar hint was shortened to point to it.
*Why*: the sidebar hint was getting too long to read as shortcuts were added.

**Units setting is display only, per person** (2026-09-25)
*Decision*: a Units switch (mm, cm, m, in) changes how lengths are shown and typed; designs stay stored in whole millimetres. The choice is a personal preference kept in localStorage, the same in every project, not part of a project or its save.
*Why*: no save format change, and a project looks the same to everyone whatever unit they prefer. Canvas labels show the unit (e.g. "116.4 cm") so they're never ambiguous; typed numbers accept a comma as the decimal separator.

**Sidebar tabs and an inspector on the right** (2026-09-25)
*Decision*: the left sidebar keeps the project header and puts everything else in four tabs: Add (new-part colour, carcass, panels, fittings), Parts (parts list, overlap warning, Clear all), Settings (units, boards) and File (open and save). The Selected inspector moved to its own panel right of the canvas. The Parts tab shows the part count and a red dot when parts overlap. The "Units" heading above the Box button became "Carcass", since Units now means the measurement setting.
*Why*: the single long sidebar needed scrolling to reach the inspector while editing. Tabs were chosen over hover flyouts, which close when the mouse slips off, don't work on touch screens and open by accident.

**Foldable sidebar sections instead of tabs** (2026-09-25)
*Decision*: the sidebar's tabs were replaced with foldable sections (Add and Parts open by default, Settings and File folded), each remembering whether it's open in this browser. The Parts header keeps the part count and the red overlap dot, so they show while folded. The inspector stays on the right. Replaces the tabs from earlier the same day.
*Why*: more sections are coming, and four tabs wouldn't scale; a new section is just another `CollapsibleSection`. Chosen by the user over a VS Code-style icon rail.

**Releases: semantic versions, a changelog shown in the app** (2026-09-26)
*Decision*: versions are `MAJOR.MINOR.PATCH`, starting at 1.0.0: minor for features, patch for fixes, major for removals, breaking behaviour or big redesigns. `CHANGELOG.md` gets a line for every user-facing change and is shown in the app as "What's new"; after an update, a one-time notice says what version people are on. Releases are git tags (`v1.1.0`) with GitHub releases. Details in [releasing.md](releasing.md).
*Why*: people using a hosted or self-hosted copy need to know which version they have and what changed, and a changelog in the app reaches them without watching the repository.

**MIT licence** (2026-09-26)
*Decision*: the project is released under the MIT licence.
*Why*: the simplest common open-source licence; it keeps the door open for paid hosted features later. Chosen over AGPL-3.0 and Apache-2.0.

**Crash screen** (2026-09-26)
*Decision*: an error boundary shows "Something went wrong" with a Reload button and the error details (with the app version) instead of a blank page.
*Why*: a rendering bug used to blank the whole app; projects are autosaved, so telling people a reload is safe is the right fallback.

**Autosave never writes a broken design** (2026-09-26)
*Decision*: before each autosave, the design is checked with `readProject`; if it fails, nothing is written and the last good save stays.
*Why*: found while testing the crash screen: a bug that corrupts the design in memory would otherwise be autosaved over the good project, turning it into "can't open".

**Releases are prepared locally and published by a GitHub Action** (2026-09-26)
*Decision*: `pnpm release <patch|minor|major>` moves the changelog's "Unreleased" notes under the new version, bumps `package.json`, runs the checks, commits and tags. Pushing the tag runs the Release Action, which checks the tag, tests and builds, and creates the GitHub release with the changelog notes and a zip of the build. The Action doesn't deploy yet.
*Why*: releases are easy to get wrong by hand. The changelog is updated before tagging rather than by the Action, so the tagged commit already contains the finished changelog and version.


**Public repository, `main` protected** (2026-09-26)
*Decision*: the repository is public; only the owner can push, others contribute through issues and pull requests (Actions on a first-time contributor's PR wait for approval). A GitHub ruleset, "Protect main", blocks force-pushes to and deletion of `main` for everyone, the owner included. Change it under Settings → Rules → Rulesets.
*Why*: open to contributions without risking the history or the release tags that point into it.

**Search and link-preview tags** (2026-09-26)
*Decision*: `index.html` has a title, description, Open Graph and Twitter/X card tags (no image yet). The full-URL parts (canonical link, `og:url`, `sitemap.xml`, and the sitemap line in `robots.txt`) are added at build time only when `SITE_URL` is set, by a small plugin in `vite.config.ts`. The app is a single page, so there's one set of tags.
*Why*: good previews when links are shared, and a clear main address for search engines. The address isn't chosen yet, and self-hosted copies shouldn't claim to be the main site or point at it, so the URL comes from the build, not the source.

**Renamed to Boardcut, at boardcut.app** (2026-09-26)
*Decision*: the app is called Boardcut (was Room Designer) and will be served at https://boardcut.app. The name appears in the page title, sidebar, messages, docs, the package name and release zips (`boardcut-v1.1.0.zip`); saved files default to `boardcut-<date>.json`. Browser storage keeps the old `room-designer` names (IndexedDB database and localStorage keys).
*Why*: a short, memorable name that says what it's for (boards and a cut list), not tied to closets only. Storage names are invisible to people, and renaming them would lose everyone's stored projects and settings.

**Hosted on Cloudflare Workers** (2026-09-26)
*Decision*: boardcut.app is served by Cloudflare Workers as static files only (`wrangler.jsonc` points at `dist/`, no Worker code), built and deployed by Cloudflare's Git integration with `SITE_URL=https://boardcut.app` set as a build variable. Chosen over GitHub Pages and Vercel.
*Why*: free with unlimited bandwidth, a custom domain, preview links for branches, and room for a backend (Workers, D1) later on the same host, so the address, and with it people's stored projects, never has to move. Vercel's free plan doesn't allow commercial use.

**Hanging guide heights are a browser setting** (2026-10-07)
*Decision*: the lengths and names of the hanging guides, and whether they show, are preferences kept in localStorage with the units (`useSettingsStore`), starting from the old fixed 1000 and 1700 mm. Up to six guides.
*Why*: how long a person's clothes are says more about them than about a design, and it needs no save format change.
*Instead of*: saving them in each project (a `FORMAT_VERSION` bump; worth it only if designs should carry their own clothes lengths), and the fixed two guides.

**Sliding doors are a door with a panel count** (2026-10-08)
*Decision*: a set of sliding doors is one `door` piece with optional `sliding` (2 to 4 panels) and `overlap` (default 50 mm). `width` and `height` are the whole set, tracks included; the panels (alternating front and back lane, drawn overlapping) and the 30 mm top and bottom tracks are worked out from them, like a double door's leaves. The tracks are hardware (cut to the set's width), not pieces. Sliding doors have no hinges or swing. This needed a save format bump (v9), as v4, v7 and v8 did for optional fields, so an older app refuses such a save instead of showing one hinged door.
*Why*: it reuses everything a door already has (cut list, banding, grain, handles, placing, undo) and adds no new part kind.
*Instead of*: a box-like group that owns its panels and tracks as pieces (more to keep in sync for little gain), and giving pieces a front-to-back position now, which is the proper way to show the lanes in the side and 3D views and is left for later: the set is one slab there.

**Trim boards and the ceiling height** (2026-10-08)
*Decision*: a cornice and a filler strip are two new piece kinds, plain forward-facing boards cut from the front board and placed flush with the front of the unit (like an inset door). A new cornice is put on top of the parts on the wall, as wide as them. The room gets an optional `height` (the ceiling), shown as a dashed line in the front view with the gap above the highest part; "Up to the ceiling" on a filler makes it taller to reach it, and on a cornice moves it up to touch. Saved as format v10.
*Why*: real installs never fit a room exactly, and the gaps to walls and ceiling are closed with exactly these boards. The ceiling is what makes the gap measurable.
*Instead of*: one "trim" kind with a type (more switches in every place that handles kinds), a ceiling that is a part (it isn't built or cut), and a ceiling per wall (rooms have one ceiling height).

**Front-to-back position is an optional `z`** (2026-10-09)
*Decision*: parts and boxes get an optional `z`, the distance in mm from their wall to their back face. Absent means automatic, the placement `depthStart` always did, so old designs look the same; `depthStart` returns `z` when there is one, and the front of the unit (where doors, the plinth and trim go) follows parts that were moved. A box has one `z` that places all its panels (back panel at `z`, the rest in front of it); parts inside it keep their own, and Separate box gives panels each their own. Sliding doors use two lanes, one panel thickness plus 6 mm apart, with the set's `z` the back lane. Saved as format v11. Editing is by typing, not dragging, since only the front view is editable.
*Why*: sliding door lanes, trim set forward and shelves set back from the front all need it, and every view and the clash check already went through `depthStart`, so it is the one place to change.
*Instead of*: a `z` on every box panel (they are rebuilt from the box, so they'd fight it), and storing the automatic value on every part (it would freeze today's placement and stop it following the unit).

**Board materials and span warnings** (2026-10-09)
*Decision*: each board gets a material (chipboard, MDF, plywood, solid wood; chipboard when unset) in `boardMaterials`, set under Settings → Boards next to the free-text name, which stays for the cut list. `lib/spans.ts` turns the body board's material and thickness into the longest span a shelf can have before it sags (700 mm for 18 mm chipboard, scaled by thickness to the power 0.75), and a rod's diameter into its limit (48 times the diameter). A shelf over its limit is outlined orange, marked in the Parts list and explained in the Selected panel. The limits are rules of thumb for clothes and folded things, not engineering figures, and a warning never blocks anything. Saved as format v12.
*Why*: how far a shelf sags depends on its material as much as its thickness, and the same material is what a cost estimate and textures will need later. The free-text name can't be read by the app.
*Instead of*: a thickness-only table (wrong for anything but chipboard), a material per part (thickness already belongs to the board, so material does too), and a load-per-shelf setting (a later refinement; the warning assumes a normal load).

**Long rods get centre supports, not a warning** (2026-10-09)
*Decision*: a rod longer than its span limit (48 times its diameter) isn't flagged. It gets as many centre support brackets as keep every stretch under the limit (one more for each further limit's worth of length), listed in the hardware list as "Rod centre support brackets" by diameter, and the Selected panel says how many. Only shelves get the orange warning.
*Why*: a rod has a hardware fix that costs a few pounds and needs no change to the design, whereas a shelf has to be redesigned (a divider or a thicker board), so only the shelf needs a warning.
*Instead of*: warning about long rods (which would nag about something the hardware list already solves), and placing the brackets as parts on the drawing (they have no size or place worth drawing yet).

**Joint type decides the carcass fasteners in the hardware list** (2026-10-10)
*Decision*: the project has a joint type (`joints`: screws, confirmat screws, or cam locks with bolts and dowels; screws when unset), set under Settings → Boards → Joints. It decides which rows the hardware list gives for the joints it already counted: where a top, bottom or rail meets a side or divider, and each fixed shelf's two ends. Screws and confirmat screws use the same counts as before (2 in a narrow joint, 3 across a deep one, 4 per fixed shelf); cam locks go one per narrow joint and two per deep one, each with a bolt and two dowels. Back panel nails and shelf pins don't change. Nothing is drawn on the parts, and the counts are typical figures, not exact. Saved as format v13.
*Why*: how a wardrobe is assembled changes what you buy, and the joints were already found for the screw count.
*Instead of*: a joint type per joint or per part (more control than the shopping list needs), and drawing drill holes (a much bigger job, and the item on the roadmap for hardware symbols).

**Anti-tip brackets and wall anchors are derived, not set** (2026-10-10)
*Decision*: the hardware list gives two anti-tip brackets for every unit taller than 700 mm, and a wall anchor with screw for each bracket. A unit is a top board (a horizontal board whose top is level with, or above, the sides it is joined to, and higher than 700 mm from the floor), so a box is one unit and so is each loose-panel carcass; the joins are found the way the carcass screws are. There is no setting, nothing is drawn, and no save format change.
*Why*: it's a safety item that is easy to forget, and the unit is already known from how the boards join. The counts are typical, and the anchor type depends on the wall, which the app doesn't know.
*Instead of*: a setting to switch it off (a wardrobe taller than 700 mm should be fixed, so it isn't offered), and per-bay counts (one pair per unit is the usual advice).

**What opens a door or drawer is an optional `handle`** (2026-10-10)
*Decision*: doors and drawers get an optional `handle` (`bar`, `knob`, `profile` for a J-profile grip, or `push` for a push-to-open latch on hinged doors). Absent still means "a handle or knob", counted as before, so older designs are unchanged; `noHandle` stays and wins over it (no separate "none" value). A drawer's push-to-open stays with its runners (`close: 'push'`) rather than being a second way to say it, and sliding doors can't be push-to-open. The hardware list counts each kind, one per door leaf, sliding panel or drawer, and gives J-profile as one row per front, cut to its width (a sliding panel's height). Nothing is drawn, and size and hole spacing aren't covered. Saved as format v14.
*Why*: what to buy differs by type, and handleless is mostly a choice of grip rather than no grip.
*Instead of*: replacing `noHandle` with a single value (it would need a converter for every old save with `noHandle`), and a handle size per part.

**Grain is drawn, and glass and mirror are a door's `pane`** (2026-10-11)
*Decision*: grain lines are drawn from settings that already existed (a board marked as having a grain, and each part's grain direction), so the drawing needs no saved data. In the flat views a part's face shows lines when its grain lies along the face (`lib/grain.ts`: across or up in each view), and none when it runs into it (end grain). In 3D each face gets a shared wood texture turned to the grain's axis in the room, with banded edges and end faces left plain. Glass and mirror are an optional `pane` on a door (also sliding and double ones): the door gets a fixed 4 mm thickness instead of the front board's, loses colour, banding and grain, is drawn pale blue or silver with a shine and made see-through or shiny in 3D, is left out of the cut list, and each leaf or panel is a "Glass pane" or "Mirror pane" row in the hardware list with its size, since panes are bought to size, not cut from board. Saved as format v15. Print drawings stay line art, without grain.
*Why*: the grain setting existed only for the cut list, so you couldn't see it. A glass or mirror door changes what you buy, and isn't a board, so it doesn't belong in the cut list or follow the board's thickness.
*Instead of*: a texture or finish per board (a later step; this needs the grain first), a pane thickness setting (4 mm is the common size), and framed glass doors (frames need profiles and hardware that aren't modelled).

**Sheet layout is optional, per board** (2026-10-12)
*Decision*: a board is bought either cut to size (the default, and what the app has always assumed: the cut list is the order list, and downloads as CSV for a shop) or as whole sheets. Only a board bought as sheets has a setup in `boardSheets` (sheet length along the grain, width, and saw cut, in mm), starting from the usual sheet of its material (2800 × 2070 for chipboard, 2440 × 1220 for MDF, plywood and solid wood), and only it gets a sheet layout in the cut list. The layout (`lib/sheets.ts`) is a guillotine packing: parts biggest first, into the free space they fit most tightly (best short side fit), splitting along the shorter leftover side, with the saw cut left between parts and a new sheet when none has room. Parts on a board with grain are never turned (the grain runs along the sheet's length); parts too big for the sheet are listed. It is good rather than optimal, and shows each sheet to scale with each part's size, not numbers matching the cut list. Saved as format v16. The layout is also in the printed cut list.
*Why*: some people buy sheets and cut them, others order pieces already cut, and neither should have to deal with the other's tools. A layout also needs a sheet size per board, which only the first group knows.
*Instead of*: one layout setting for the whole project (a shop might cut the body board but order fronts cut), and a cost estimate, which is left for a later feature that will cover costs for everything.

**Looks are applied, not saved** (2026-10-12)
*Decision*: a look (`lib/looks.ts`) is a named set of board colours, edge banding colours and grained boards, applied in one undo step by `applyLook`; it only writes what a project already stores (`boardColors`, `edgeColors`, `grainedBoards`), so the project doesn't remember which look it came from (the picker marks the one that matches right now) and the save format doesn't change. Parts with a colour of their own keep it unless the person ticks "Also reset parts I coloured myself". The materials, thicknesses and the colour new parts start with are left alone. A "Standard" look (no colours, no grain, the way a project starts) comes first in the picker, so going back to unstyled is one click rather than resetting each colour.
*Why*: it makes trying a finish a click, without a new saved field or a second way to colour a board.
*Instead of*: saving the chosen look in the project (a format bump for something that can be read back from the colours), and looks that also set the material (a look is about appearance; the material decides how far shelves span).

**One accessory kind with a type, not one kind each** (2026-10-13)
*Decision*: pull-out trouser racks, tie and belt racks, wire baskets, pull-out shoe racks and angled shoe shelves are one part kind, `accessory`, with a `accessory` type. Each starts at its own size (set in `ACCESSORIES`) and starts at the front of the unit (`depthStart`, like trim). It's bought as one fitting, so it has no board and no cut list row; the hardware list has it by type, width and depth ("with its runners" for the pull-outs is only said in the inspector, since the list names the item). It's drawn from the front with simple lines for its type and is a plain box in the other views and in 3D. Changing type changes its name, drawing and listing but not its size. Saved as format v17.
*Why*: they're all the same thing to the app (a fitting of a given size, bought whole), so one kind with a type needs one set of code and a new accessory is one line in `ACCESSORIES`.
*Instead of*: a kind for each (many switches in every place that handles kinds), and fitting them to the opening automatically (pull-outs need room for runners that varies by make, so the size is typed).

**Adjustable feet are derived from the gap under a unit** (2026-10-10)
*Decision*: the hardware list gives adjustable feet for each unit (found by its bottom board, as the anti-tip brackets find its top) whose bottom is lifted off the floor by more than a millimetre and up to 300 mm; the gap is the feet's height, so units with different gaps get separate rows. Two rows, front and back, with a foot at each end of the unit and one every 600 mm along its width. A unit sitting directly on the floor gets none (so does a wall-hung one), and a plinth board doesn't change the count. There's no setting, nothing is drawn, and no save format change.
*Why*: the feet follow from how high the unit stands, which is already in the design, and a unit with no gap has no room for feet.
*Instead of*: giving every floor-level unit feet at a default height (it would guess a gap the design doesn't show), and a feet setting per unit.

**Drawers behind doors are checked, using Z** (2026-10-10)
*Decision*: `lib/clearance.ts` finds each drawer with a door in front of it (same wall, covering over half its width and part of its height, starting at or ahead of it) and measures the gap from the door's back face to the drawer's front. It must be at least 20 mm behind a hinged door (hinges and swing) or 5 mm behind a sliding one, plus 25 mm if the drawer has a handle or knob. A tighter drawer is outlined orange, marked in the Parts list and explained under the drawer and its door; "Set back behind the door" sets the drawer's Z (and shortens its depth when it would go through the back panel). The numbers are typical figures, not exact. No save format change: it uses Z and size, which are already saved.
*Why*: with Z a drawer can sit behind a door, but a drawer flush with the unit front touches the door with no room for hinges or a handle, which doesn't work in real life.
*Instead of*: an "internal drawer" setting on the drawer (a second way to say what Z already says), and checking only when there is a clash (a drawer just touching a door doesn't clash).

**A pull-down lift is a flag on a rod** (2026-10-14)
*Decision*: a rod has an optional `lift`. A rod on a lift is listed in the hardware list as one "Pull-down wardrobe lift" by rod length, instead of its two end supports and any centre supports (the lift holds the whole rod). The rod itself is still listed to cut. Nothing is drawn differently, and the lift's size range and weight limit are left to the maker. Saved as format v18.
*Why*: a lift replaces the supports on the same rod, so it belongs on the rod, and it follows from the rod's length.
*Instead of*: a separate part kind (it would need a rod inside it), and warning about a rod that is too low or high for a lift (the right height depends on the person and the lift).

**A Dockerfile for one-command self-hosting** (2026-10-14)
*Decision*: the repository has a `Dockerfile` (a Node build stage that runs `pnpm build`, then the `dist/` folder on nginx), `docker/nginx.conf` (`index.html` never cached, the hashed files in `assets/` cached for a year, gzip), a `docker-compose.yml` (`docker compose up -d` serves on port 8080) and a `.dockerignore` that leaves out `.env`, so a local `SITE_URL` never ends up in an image. `SITE_URL` can be given as a build argument. Nothing is published to a registry.
*Why*: the app is static, so any web server works, but people who don't have Node or don't know which server to pick can run one command instead. Projects stay in each browser, so the container holds no data and needs no volume.
*Instead of*: serving with `vite preview` in the container (a dev tool, and a much bigger image), and publishing an image on release (a later step if people ask; it needs a registry and a change to the release workflow).

**An installable, offline app with a small hand-written service worker** (2026-10-14)
*Decision*: a `manifest.webmanifest`, icons (made from `favicon.svg`) and a service worker make the app installable and usable offline. The worker is written at build time by a Vite plugin (`pwa` in `vite.config.ts`, source in `src/lib/serviceWorker.ts`) with the list of every built file, and saves them all when it installs (so the 3D view works offline too). The page itself is fetched from the network first, falling back to the saved copy offline, so a new version arrives as soon as there's signal; everything else comes from the saved files, since the hashed files never change. Each build's cache is named by its build time, the worker takes over at once, and the newest two caches are kept so a page still open on the old version can load its lazy files after an update. Saved files are matched with `ignoreVary`: servers send `Vary: Origin`, and Chrome asks for the page's scripts and styles with an Origin header that the saved requests don't have, so without it a saved file isn't found and the app opens blank offline (found by testing in Chrome with the server stopped). It's registered only in production builds, and the file paths are relative, so it works in a sub-folder like the rest of the app.
*Why*: the app already runs entirely in the browser with its projects in IndexedDB, so offline use needs only the files, and people use it in workshops with poor signal.
*Instead of*: `vite-plugin-pwa` (a dependency with a lot of options for a worker this small), and showing an "update available" prompt (the app already shows a one-time "Updated to…" notice, and network-first pages need no prompt).

**Templates are built in code and opened like a file** (2026-10-15)
*Decision*: the starting designs (`lib/templates.ts`: two-door wardrobe, sliding-door wardrobe, bookshelf, closet with drawers, hall unit) are built by a small helper from the same part creators the app uses, producing a `ProjectData`, and open through `createProject({ name, design })`, the same way a file does, under the template's name (numbered if taken). Tests check that each one opens unchanged, has no clashes, span warnings or door clearance warnings, keeps its parts inside its box and has its adjustable shelves on the holes. The picker is in the Projects panel, with a preview of each (the project list's thumbnail) and a Blank choice first. No save format change.
*Why*: built in code, a template follows the format (a change that breaks one breaks the tests, instead of leaving an old file to be migrated) and its numbers (bay widths, rod heights) come from a few names rather than coordinates in a JSON file.
*Instead of*: saved JSON files (they would need to be remade by hand after each format change, or kept openable through migrations), and templates that add their parts to the current project (a template is a starting point, so it makes a new project).

**⌘ + arrows resize, and no longer nudge** (2026-10-15)
*Decision*: with one part selected in the Front view, ⌘ (Ctrl elsewhere) + an arrow resizes it by 10 mm (100 with Shift): right and up grow it, left and down shrink it, and the left and bottom edges stay (`resizeByKey`). A box's panel resizes the whole box, like dragging its handles. Several selected parts do nothing, but the key is still taken, so the browser's own ⌘← (back) doesn't leave the page. Before this the modifier was ignored and ⌘ + an arrow nudged the part like a bare arrow did.
*Why*: it gives the keyboard a way to set a size that matches the drag handles, and the modifier already means "more" elsewhere (⌘-click adds to the selection).
*Instead of*: moving the left and bottom edges too (it would shift the part's position, and the position fields would change as well), and resizing several parts together (what that means for a mixed group is unclear).

**Blocks are named copies kept in the browser, inserted like a paste** (2026-10-15)
*Decision*: a block is the same thing as a copy (`selectionParts`: the selected parts with whole boxes, saved like a project through `toProjectData`) with a name, kept in localStorage (`room-designer:blocks`, `useBlocksStore`) for every project. Inserting one goes through the same code as paste (`placeCopied`): on the wall being edited, to the right of what's there, with new ids, as one undo step, then selected. A block is read with `readProject` only when used, so it gets the same checks and format upgrades as a file, and one saved by a newer version of the app is kept as it is, marked "can't open", and never rewritten. Names are trimmed, up to 40 characters, and numbered when taken. No change to the project save format. Not covered: exporting blocks to a file, or moving them between browsers.
*Why*: copy and paste already did the hard part (placing parts, boxes and their finish clear of everything), so a block is that with a name that lasts; localStorage is where the clipboard already lives and the list stays small.
*Instead of*: IndexedDB (a schema change and a version bump for a short list), blocks inside each project (they would have to be copied into every project), and snapping blocks into a gap (the parts keep their own layout, which the person can move).

**Parts outside the room are warned about, not blocked** (2026-10-15)
*Decision*: `lib/roomFit.ts` checks every part's box in the room (through `roomBox`, front-to-back placement from `wallDepthStart`, and both lanes of sliding doors). In a room with side walls (an L or a U) the room is the rectangle its width and depth make, so a part past the left or right side, the back wall, or the front end of the side walls is outside it, whether or not there is a wall on that side (the drawing shows the walls' ends on both sides, so a warning on one side only looked wrong). The ceiling counts once its height is set. A one-wall project has no room size to speak of, so it is only warned about the ceiling. A part gets the worst overhang if there are several, with a 1 mm tolerance for rounding. It is outlined orange, marked in the Parts list and explained, by how far and past what, in the Selected panel (a box by its panels). It is a warning only, like the shelf span and drawer clearance ones; nothing is stopped or moved.
*Why*: in an L or U room it's easy to place a unit that doesn't fit the corner, and the room's size is already in the design.
*Instead of*: stopping a part at the wall while dragging (people place a part first and fit the room after, and the room size is often a guess early on), and warning only about sides that have a wall (the first version did, and it looked inconsistent with the drawing).

**The cut list can be split by wall, as a view** (2026-10-15)
*Decision*: in a room with side walls the cut list has a "By wall" choice (a browser setting, `cutListByWall`, off to start, and ignored without side walls). When on, the boards, edge banding and hardware are worked out for each wall's parts on their own (`wallRuns`, in plan order, walls with nothing left out) under the wall's name, using the same `cutList`, `bandingTotals` and `hardwareList` as the whole design, since all of them already look only at parts on the same wall. The CSV downloads get a leading Wall column, and the printed cut list follows the setting. The sheet layout is not split: sheets are cut whole, so it covers every wall's parts together and sits after the walls. Nothing is saved in the project.
*Why*: an L or U wardrobe is built and carried one run at a time, and the per-wall numbers add up to the whole design's.
*Instead of*: a wall column in the on-screen table (it would repeat the wall on every row and break grouping by section), and a per-wall sheet layout (it would split sheets that are cut whole, and buy more of them).

**Sidebar redesign, step 1: a File menu and a shorter header** (2026-10-10)
*Decision*: the sidebar is being redesigned in steps, because it had grown to about 1,900 px of open sections and seven lines of header before anything you could act on. The plan: the header holds the project and its File menu; the sidebar keeps only what's used while designing (Room, Add, Parts), in the order you work; project settings move to a dialog; Add and Parts get tidied. This first step: the header is the app name with the save state ("Saved", one word; problems still get a red line), then the project's name with a File menu beside it (Projects…, Open file…, Save to file, Print… ⌘P, and the note about keeping backups). The File section and the Projects button are gone, the piece count line is dropped (the Parts header already shows it), the version, What's new and update notice moved to a footer (with the GitHub link on its right, labelled "GitHub" rather than a bare icon, so the source is easy to find), and Room moved above Add. The "browser may clear saved projects" warning moved from always on screen into the File menu, in place of the usual backup note, since it's about saving to a file and it never goes away on its own.
*Why*: opening, saving and printing are used now and then, not while designing, so they don't need a section; a menu next to the project's name is where people look for them. Room comes first because the walls are set before parts are added.
*Instead of*: the File section and Projects button from **Foldable sidebar sections instead of tabs**. Foldable sections stay for the rest.

**Sidebar redesign, step 2: settings in a dialog** (2026-10-10)
*Decision*: the Settings section left the sidebar for a Settings dialog, opened from a gear button next to File. It has a page list on the left: Boards, Look, Construction (joints, shelf pins), New parts (depth and colour) and, set apart, This browser (units, hanging guides), since those are preferences of the browser rather than the project. It opens on the page last looked at (`room-designer:settings-page`). On Boards, each board folds to one line (swatch, name, what it's for, thickness and material or name) and one is open at a time; the long intro paragraph became one line, with the rest as short hints next to the controls they explain. The new-part colour moved from the top of Add to the New parts page, next to the depth; a line under the Add buttons shows both and opens that page.
*Why*: settings are set now and then, not while designing, and the section was the longest thing in the sidebar (four boards of eight controls each). A dialog with pages shows one topic at a time, and the sidebar keeps only Room, Add and Parts.
*Instead of*: the Settings foldable section. Not given a keyboard shortcut: ⌘, opens the browser's own settings in Chrome on a Mac.

**Sidebar redesign, step 3: a compact Add section** (2026-10-10)
*Decision*: the add buttons became small tiles, two to a row, each with a picture of the part (`PartIcon`: the part filled in inside a faint dashed carcass, so it shows where the part goes) and its name. Box leads at full width, your blocks follow it (each one a row with its part count and a ⋯ button that shows Rename, Delete and where blocks are saved), then the groups Panels, Inside (was Fittings), Fronts and trim (Fronts and Trim merged; Sliding doors sit next to Door) and Accessories. Accessory buttons have their own short names (Trousers, Ties, belts, Shoe rack, …), with the full name as the tooltip. The sidebar went from 272 to 284 px so no name wraps. The section is about 750 px instead of 1,130.
*Why*: the Add section was the longest part of the sidebar, its buttons were tall cards, and pictures are quicker to scan than words. Blocks go near the top because people who save them reuse them often.
*Instead of*: a three-to-a-row grid with the icon above the name (tried: names were cut off at this width) and the Carcass, Fittings, Fronts and Trim headings.

**Sidebar redesign, step 4: Parts warnings and Room notes** (2026-10-10)
*Decision*: the four warning paragraphs at the top of Parts became one line each (overlaps first, in red; spans, overhangs and tight drawers in orange). Clicking one selects the next part it's about, in parts-list order, switching walls as needed, so the part's own panel gives the details (how far, what to do). Clear all became a small text button under the list rather than a full-width button. The Room notes were cut to a line each, and the width and depth fields are labelled with the walls they measure instead of a note explaining it. This finishes the redesign planned in step 1: header with File and Settings, then Room, Add and Parts, then the version footer.
*Why*: the warnings repeated what the selected part's panel already says, and four of them could fill the section; a click that takes you to the problem is more useful than a description of where to look. Clear all is rarely used and shouldn't look like a main action.
*Instead of*: the warning paragraphs and the Clear all button.

**Selected panel redesign, step 1: actions on top, problems first, compact size and position** (2026-10-10)
*Decision*: the Selected panel is being redesigned in steps (it was 1,000 to 1,350 px tall for most parts, with size, position and the actions at the bottom). This step: a fixed header with the part's name and icon buttons for Duplicate, Save as block (asks for the name just below) and Delete (`InspectorHeader`); the body scrolls under it. Warnings for the part (span, overhang, drawer clearance, door swing, runners too short) come first, tinted. Then Size and Position as compact fields three to a row (`FieldGroup`, `PositionFields`, `NumberField compact`), the unit in the group title; the thickness is greyed and read-only, explained on hover, and the depth and Z notes became tooltips. Fit between sides is a link in the Size title, with its reason as the tooltip. The box and several-parts panels use the same header and fields. Next steps: options in foldable groups, paragraphs turned into short facts, then the box and several-parts panels.
*Why*: size, position and the actions are what's used most and were off screen; problems were mixed in among options where they were easy to miss.
*Instead of*: the stacked one-per-row fields, the Duplicate/Delete/Save as block buttons at the bottom, `ZField` and `SaveBlockButton`.

**Selected panel redesign, steps 2–4: foldable groups, facts and ⓘ, box and several parts** (2026-10-10)
*Decision*: below size and position, a part's own options are in a foldable group titled by its kind (Door, Sliding doors, Drawer, Shelf, Rail, Rod, Filler strip, Cornice, Accessory; open by default, remembered per kind), and its colour, edge banding and grain are in a Finish group, folded by default, with the colour as a swatch on its header. Every choice is one row (`ChoiceRow`, a segmented switch; `SelectRow`, a dropdown for the handle, drawer closing and accessory type, which were columns of radio buttons). Checkboxes became Yes/No or named switches (shelf Type Adjustable/Fixed, Soft-close, Pull-down lift). Explanations that were always-on paragraphs (overlay vs inset, wide-angle hinges, runners, closing, panes, sliding lanes, banding, accessories) are behind an ⓘ next to the option, which opens the text under its row on click (a hover tooltip doesn't work on touch). Worked-out numbers became short `Facts` lines (hinges, front and box size, runner length, panel size, centre supports, gap to the ceiling). Fit between sides is a full-width tinted button under the size fields, labelled with why it can't when there are no sides (moved from a link in the Size title after it proved too hard to spot). The box panel has a Box group (top and bottom between or on the sides, Separate panels) and the same Finish group. Every part's panel now fits a 900 px window; a door went from 1,353 px to about 740.
*Why*: options, explanations and numbers were one long column of the same weight, so nothing stood out and the panel needed scrolling for most parts.
*Instead of*: the radio columns, the always-on paragraphs and the Fit between sides link.

**The cut list as a full view** (2026-10-10)
*Decision*: the cut list fills the drawing area (inset 12 px, above the canvas toolbars) instead of floating in a 500 px box. A header holds the title, totals (boards to cut, sheets, edge banding, hardware items), a Whole room / By wall switch (was a checkbox), the two CSV downloads and a Print button. The print dialog belongs to the sidebar, so the button fires a `room-designer:print` window event (`PRINT_EVENT`) that the sidebar listens for, as it does for ⌘P. Each list (the room, or each wall) is a two-column grid: the boards table, with a sticky header, and beside it the edge banding and hardware (one column under 1,100 px). Sheet layouts are drawn in a grid, two or more to a row. Printing is unchanged: the same tables stack as before.
*Why*: the floating box was too narrow to read, its title sat under the wall tabs, and by wall it was a long column of small tables.
*Instead of*: the floating cut list panel.

**Phones and tablets: drawers, a bottom sheet and pinch zoom** (2026-10-10)
*Decision*: up to 1,100 px wide the drawing takes the whole screen. The sidebar becomes a drawer from the left, opened by a ☰ button in the edit toolbar and closed by ×, a tap beside it, or adding or picking a part (`useLayoutStore`, not saved). The Selected panel slides in from the right while something is selected, with a × (Done) that deselects; on a phone held upright (640 px and narrower, portrait) it's a sheet along the bottom, up to 58% of the height, that can fold to its header. The drawer slides by `left`, not a transform, since a transformed ancestor would trap the dialogs the sidebar renders (Settings, Projects, Print) inside the closed drawer. Toolbars: keyboard hints hidden, the view switch goes under the edit tools when space is short or the panel is open, the bottom tools wrap (a scrolling row would clip the Export menu), Shortcuts is hidden on touch phones. Two fingers pinch to zoom and pan the drawing (a `pinch` gesture in `Canvas2D`, started in the capture phase so a part under the second finger doesn't claim it). On a phone held upright a dismissible note suggests turning it sideways (`room-designer:rotate-hint-dismissed`). Desktop is unchanged.
*Why*: on a phone the two sidebars left no room for the drawing, and the toolbars overlapped.
*Instead of*: rotating the app on phones by CSS, which was suggested: it would fight the phone's own rotation and turn touch coordinates sideways, so a hint to rotate the phone was chosen instead.

**Upper limits on sizes, positions, thickness and part count** (2026-10-11)
*Decision*: `normalizePiece` and `normalizeBox` keep every size, x, y and z within 50 m (`MAX_LENGTH`), board thicknesses stop at 100 mm (`MAX_THICKNESS`, in `validate` and `setThickness`), and `validate` refuses a save with more than 5,000 parts (`MAX_PIECES`), so it shows as "Can't open" instead of being cut short. Sizes already had a lower limit of 1 mm; there was no upper one.
*Why*: an audit found that a damaged or hand-made file with a 1e18 mm panel or a 1e9 mm board passed validation, autosaved, and then hung or crashed the tab every time it opened (the shelf holes, the grid and the clash check all grow with size or part count), locking people out of their other projects. 50 m is beyond any room (rooms stop at 20 m), so no real design changes. It's not a save format change: saves that open are the same, only impossible values are clamped.

**Tabs keep each other up to date** (2026-10-11)
*Decision*: `ProjectStorage` gets `onChange(listener)`. The browser storage posts a project's id on a `BroadcastChannel` (`room-designer:projects`) in the same turn as each write or delete, and `useProjectsStore` catches up: the list takes the new record (or drops a deleted one), and if it's the open project with no unsaved edits, the tab reloads it (`catchUp`). If it was deleted there, or saved by a newer version this tab can't read, the tab moves to another project without saving (`leaveCurrent`, shared with deleting the open project). Unsaved edits in this tab still win, as they're newer and saved within half a second.
*Why*: with the same project open in two tabs, each autosave wrote that tab's whole design over the other's edits, a project deleted in one tab was written back by the other, and a tab left open from before an update could save an older format over a newer one. Posting in the write's turn means even the save made while a tab closes is announced; a read started after hearing waits for the write, as IndexedDB runs overlapping transactions in order. A cloud backend can call the same listener for changes from other devices.
*Instead of*: locking a project to one tab (Web Locks), which needs a read-only mode in the UI, or comparing timestamps before every save, which would need a read before the write and break saving while the page closes.

**Hanging rods hang mid-depth** (2026-10-11)
*Decision*: `depthStart` places a rod without its own Z halfway between the back panel's front face and the front of the unit (rounded to whole mm), and rods no longer count towards where the front of the unit is. A Z typed in the Selected panel still wins.
*Why*: rods had no case of their own, so they sat flush against the back panel like a shelf, where no hanger fits, and the side, top and 3D views and the clash check all showed them there. A wardrobe rail is fitted near the middle of the depth so hangers clear the back and the doors.

**Dialogs share `useDialog` for Escape and focus** (2026-10-11)
*Decision*: every dialog and side panel puts the ref from `useDialog(onClose, { modal })` on its `role="dialog"` element instead of its own window Escape listener. Escape closes only the newest open one (a module-level stack), and a field that uses Escape itself (`EditableName`) keeps it with `preventDefault`. Modal dialogs (Settings, Projects, What's new, Print, Open file) are `aria-modal`, take focus when they open unless something in them has `autoFocus`, keep Tab inside, and give focus back when they close. The cut list and the Shortcuts panel pass `modal: false`.
*Why*: dialogs didn't move focus into themselves, so Tab and the keyboard reached the page behind them, and each listened for Escape on `window`, so Escape closed Print and the Settings under it together.
*Instead of*: the per-dialog Escape listeners and the cut list's and Shortcuts panel's "is another dialog open" checks.

**Security headers on every response** (2026-10-11)
*Decision*: the build ships `public/_headers` (Cloudflare's format, also read by Netlify) with a Content Security Policy (`default-src 'self'`, scripts only from the app's own files, inline styles allowed for React's `style` attributes and the print pages' `<style>`, `data:`/`blob:` images for PNG export, no plugins, no framing), `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer` and a `Permissions-Policy` turning off the camera, microphone, location, payment and USB. The Docker image sends the same headers from `docker/security-headers.conf`, included in each nginx `location` (nginx drops server-level `add_header` lines in a location with its own), and hides its version (`server_tokens off`). `pnpm preview` serves them too (`productionHeaders` in `vite.config.ts`), and `headers.test.ts` checks the two copies match. The dev server doesn't send them, as hot reload needs inline scripts.
*Why*: an audit found neither host sent any security headers. There's no known XSS hole, so the policy is defence in depth: if one appeared, injected scripts couldn't run or send data elsewhere, and another site couldn't frame the app to trick someone into deleting a project.

**Release workflow: token out of reach, actions pinned** (2026-10-11)
*Decision*: `release.yml` grants nothing at workflow level and `contents: write` only to its one job, checks out with `persist-credentials: false`, and only the last step (`gh release create`) gets the token, through `GH_TOKEN`. Actions are pinned to commit SHAs with the release in a comment (checkout v4.4.0, pnpm/action-setup v4.3.0 — what `v4` pointed to — and setup-node v4.4.0).
*Why*: checkout otherwise leaves the write token in `.git/config`, where any dependency's code run by `pnpm install`, the tests or the build could read it and tamper with releases; and a tag like `@v4` can be moved to other code by whoever controls the action's repository.

**Docker image runs nginx as an ordinary user** (2026-10-11)
*Decision*: the image is built on `nginxinc/nginx-unprivileged:alpine` instead of `nginx:alpine`, and nginx listens on 8080 inside the container (an ordinary user can't use ports below 1024); `docker-compose.yml` maps 8080 to 8080.
*Why*: in the stock image nginx's main process runs as root, so a hole in nginx would mean root in the container. It's the same nginx, kept by the same people.
*Instead of*: port 80 inside the container. Anyone running the image with `-p …:80` has to change it to `-p …:8080`.

**The primary selection is derived, not stored** (2026-10-11)
*Decision*: the design store keeps only `selectedIds`; the primary part (the one the inspector shows, the last clicked) is its last entry, read through `selectedIdOf`.
*Why*: every action already kept `selectedId` equal to `selectedIds.at(-1)`, and five places repeated the "drop missing ids, re-pick the primary" code to keep them in step.
*Instead of*: a separate `selectedId` field.

**One `Design` shape, defaults dropped in one place** (2026-10-11)
*Decision*: `lib/project.ts` defines `Design`, a design with every setting present (the shape the store keeps), with `newDesign()` for the defaults and `designOf` to fill in what a save leaves out. Leaving defaults out of a save happens only in `compact`, which both `toProjectData` and `validate` use. The save format and its key order are unchanged.
*Why*: each project setting was listed by hand in about eight places (the saved type, `toProjectData`'s parameter and body, `validate`, both store load paths, the undo snapshot and the autosave check), and the "leave out when empty" test was repeated seven times. Missing one place could silently stop a setting from being saved.

**One table for what each kind of part is** (2026-10-11)
*Decision*: `KINDS` in `lib/defaults.ts` holds every per-kind fact: the label, the board and thickness axis, the starting size, the usually banded edges, the usual grain, and three flags: `upright` (sides and dividers), `spans` (fits between the sides) and `setsDepth` (sets how deep the unit is). `autoBands` and `autoGrain` read it and keep only the exceptions (back rails, glass doors).
*Why*: the same facts were spread over `PIECE_LABELS`, `BOARD`, a `dimensions()` switch, two switches in `edges.ts`, `FITS_BETWEEN_SIDES`, a kind list in `depthStart`, and "side or divider" written out in four files. A new kind had to be added to each, and missing one went unnoticed.
*Instead of*: `PIECE_LABELS`, `BOARD`, `FITS_BETWEEN_SIDES` and the separate switches. How a part is placed front to back stays in `depthStart`, which depends on the part's own options as well as its kind.

**Part options are cleaned by one table** (2026-10-11)
*Decision*: `normalizePiece` keeps each optional part field by its rule in `OPTIONS` (`lib/geometry.ts`): the value when it's valid and applies to the part, otherwise nothing. A rule sees other fields only as already cleaned. The type requires every optional `Piece` field to have a rule. `validate` passes a saved part's fields straight to `normalizePiece` instead of reading each one itself, and a normalised part always has its fields in one order. Hinge options now never apply to sliding doors: a right-hinged door switched to sliding forgets its hinge side, as it already forgot its other hinge options. Before, it kept the side unless the door was double. What every saved sample opens into is pinned in `fixtures/opened/`, and only the key order changed.
*Why*: about 25 delete branches mixed raw and cleaned values (whether a door was double came from the raw value in one rule and the cleaned one in another), and `validate` had a second hand-written list of every field. A new field had to be added in both, with matching type checks.
*Instead of*: the delete branches in `normalizePiece` and the per-field reading in `validate`.

**No robots.txt or sitemap, and no dev server restart on release** (2026-10-11)
*Decision*: the build no longer writes `robots.txt` and `sitemap.xml`. The `seo` plugin in `vite.config.ts` only adds the canonical link and `og:url` when `SITE_URL` is set. The plugin that restarted the dev server when `package.json`'s version changed is gone too.
*Why*: a `robots.txt` that allows everything does the same as having none, and a sitemap listing the one page of a single-page app tells search engines nothing they won't find. Both needed their own dev server route and an exclusion from the offline file list. The restart only mattered for the version shown in a dev server left running across a release.
*Instead of*: the generated files from the 2026-09 search-engine entry above. After a release, restart `pnpm dev` to see the new version number.

**One copy of the security headers** (2026-10-11)
*Decision*: `public/_headers` is the only list of security headers. The Docker build turns its `/*` section into nginx's `add_header` lines (an `awk` step in the `Dockerfile`) and fails if the Content Security Policy is missing. `docker/security-headers.conf`, the `productionHeaders` parser that let `pnpm preview` send the headers, and the test that kept the two copies in step are gone. `headers.test.ts` still checks the policy itself. Tests are now type-checked in their own project (`tsconfig.test.json`) with Node's types. Before, they only got them because one test imported `vite.config.ts`, which gave the whole app project Node's types.
*Why*: two copies, a parser and a test existed only to keep one list the same in two formats.
*Instead of*: the second copy for nginx from the security headers entry above. `pnpm preview` no longer sends the headers; run the Docker image (`docker compose up --build`) to try a policy change.

**Appliances are one kind with a type, and aren't bought or cut** (2026-10-19)
*Decision*: a fridge, washing machine, dishwasher, oven, microwave, gas stove, gas hob and air vent are one part kind, `appliance`, with an `appliance` type, like accessories. Each starts at the standard size and height of its type (set in `APPLIANCES`). They are stand-ins to check how they fit a kitchen, so they have no board, no cut list row and no hardware list row. Built-in ones (dishwasher, oven, microwave) start flush with the front of the units on their wall and the rest stand against the wall (`depthStart`); they don't set the unit's depth. They take part in the clash check, so one that overlaps a unit's panel is flagged. Saved as format v19.
*Why*: it's the same shape as accessories, so it reuses the same places that handle a typed part, and a new appliance is one line in `APPLIANCES`. Keeping them out of the lists means the cut and hardware lists still say only what to buy for the units.
*Instead of*: adding them to accessories (those are bought fittings that go inside a unit, and these are separate pieces that stand beside or under it), and a kind each.

**Google Drive sync runs in the browser, one file per project** (2026-10-19)
*Decision*: a build with `VITE_GOOGLE_CLIENT_ID` can sync every project with a `Boardcut` folder in the person's Google Drive, with no server of ours. Sign-in is Google Identity Services' token flow with the `drive.file` scope only (the app sees just the files it made and the folder the person chose in Google's picker), the Drive REST API is called with `fetch` (`lib/drive.ts`), and `public/_headers` allows Google's sign-in and picker scripts, frames and `www.googleapis.com` (the only change to the policy; the scripts allowed are listed in `headers.test.ts`). Each project is one JSON file (`<name>.json`, the `ProjectData` of Save to file) with the project's id in the file's app properties, so a project made on one device opens as the same project on another. The file's name is the project's name, either way. Nothing about it is saved in a project or its format. What was synced is kept in this browser (`room-designer:drive-links`: per project, the Drive file, Drive's modified time, and our updated time and name at that moment), so a side has changed if its time or name differs from that. `planSync` (`lib/driveSync.ts`, pure) turns that into upload, import, push, pull or conflict per project, and `syncOnce` carries it out, recording each file as it goes. Syncing runs 1.5 s after a save, when the tab comes back into view, when the connection returns, and every minute; Web Locks keep two tabs from syncing at once. A conflict (both changed, or never linked) keeps Drive's version as a copy named "… (Drive copy)" and sends this device's. A project deleted here has its file's id queued (`room-designer:drive-trash`) and moved to the Drive trash, so it comes back from there for 30 days and a delete made offline is not undone by the next import. A linked file that has gone is uploaded again rather than the project deleted, and files that can't be opened (newer version, damaged) are never overwritten. There are no refresh tokens without a server: the access token (an hour) is renewed quietly, and where the browser blocks that the person is asked to reconnect with a click.
*Why*: no accounts or backend to run, which is what the app promised, and nothing is lost: every change is a copy somewhere. `drive.file` is not a sensitive scope, so Google asks for no security review.
*Instead of*: a backend with accounts (a lot to run, and the decision to stay local-first), the full `drive` scope (reads the whole Drive; needs a review), the hidden app-data folder (the person can't see or take the files), last-write-wins (loses an edit silently), deleting a project's file for good (the trash is recoverable), and deleting a project here when its file is trashed in Drive (a stray click in Drive would take the only copy).

**AI agents build through a spec and a page API, not an MCP server** (2026-12-21)
*Decision*: AI agents design in Boardcut through `window.boardcut` (`src/ai/boardcutApi.ts`), called by an agent that drives the browser (e.g. Claude in Chrome). They describe a design as a spec (units → sections → zones of drawers, hanging space and shelves; `lib/aiSpec.ts`), and `buildFromSpec` works out every board, so the agent never places panels in mm. A build opens as a new project, or with `replace` goes over the open one as one undo step, through the same store actions as a click. Instructions for agents are a static file, `public/ai/skill.md`, which the "Build with AI" dialog's copyable prompt points to. An agent that can't drive a browser gives the person the spec as JSON to paste into the same dialog. Results and mistakes come back as JSON (`errors` with the path of each mistake, `warnings` from the clash, sag and door clearance checks) so the agent can correct itself. Nothing new is saved: the spec is turned into an ordinary `ProjectData`.
*Why*: the app has no server, so there's nothing for a remote MCP server or API to call; the page itself is the only place the design lives. A browser-driving agent can reach it with no install of ours, and the paste box covers every other AI. A spec is what people (and AIs) say, and it can't produce panels that don't meet.
*Instead of*: a local MCP server bridged to the tab over a localhost WebSocket (an install for every user, and Chrome's local-network permission prompt), and having the agent write `ProjectData` itself (every panel position worked out by hand, easy to get wrong).
