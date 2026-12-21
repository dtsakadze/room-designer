import type { Box, Piece, PieceKind, Thickness } from '../types'
import { withBoxPanels } from './box'
import { clearanceWarnings } from './clearance'
import { DEFAULT_THICKNESS, DEFAULT_UNIT_DEPTH, SLIDING_PANELS, createPiece, pieceLabel } from './defaults'
import { findClashes, normalizePiece } from './geometry'
import { newId } from './ids'
import { type ProjectData, toProjectData } from './project'
import { DEFAULT_HOLE_PITCH, isAdjustable, snapToHoles } from './shelfPins'
import { spanWarnings } from './spans'

/*
 * A design described the way a person (or an AI) would say it: units made of
 * sections side by side, each a stack of zones (drawers, hanging space,
 * shelves). `buildFromSpec` works out every board from it, so whoever writes
 * the spec never has to place panels in mm. The format is documented for AI
 * agents in public/ai/skill.md; keep the two in step.
 */

/** A band of a section, bottom to top. `height` is its free height inside, in mm; without one it shares what's left. */
export type ZoneSpec =
  | { type: 'drawers'; count: number; height?: number }
  | { type: 'hanging'; height?: number }
  | { type: 'shelves'; count?: number; height?: number }

/** One bay between two sides or dividers. `width` is its inside width in mm; without one it shares what's left. */
export type SectionSpec = {
  width?: number
  zones: ZoneSpec[]
  /** The door over this bay when the unit has hinged doors. `auto`: none over a bay with drawers, otherwise single up to 600 mm wide and double above. */
  door?: 'auto' | 'none' | 'single' | 'double'
}

/** One carcass standing on the floor, outside sizes in mm. */
export type UnitSpec = {
  width: number
  height: number
  depth?: number
  /** Height of a plinth under the unit, in mm; absent or 0 for none. */
  plinth?: number
  doors?: 'none' | 'hinged' | 'sliding'
  /** Panels in the set of sliding doors (2 to 4); absent picks by width. */
  slidingPanels?: number
  sections: SectionSpec[]
}

/** A whole design: units stand side by side, left to right, centred on the wall. */
export type DesignSpec = { name?: string; units: UnitSpec[] }

export type BuildResult =
  | { ok: true; project: ProjectData; warnings: string[] }
  | { ok: false; errors: string[] }

/** Free height a drawer zone gets per drawer when it doesn't say. */
const DRAWER_HEIGHT = 200
/** How far below the board above it a hanging rod's underside sits. */
const ROD_DROP = 100
const ROD_DIAMETER = 25
/** Wider bays than this get a double door when the door is left to `auto`. */
const SINGLE_DOOR_MAX = 600
/** Hanging space shorter than this only fits shirts folded in half. */
const MIN_HANGING = 800

const T: Thickness = DEFAULT_THICKNESS

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const isLength = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value > 0

/** Splits `total` between items that ask for a size and those that don't, which share the rest equally. */
function share(total: number, asked: (number | undefined)[]): number[] | null {
  const fixed = asked.reduce<number>((sum, size) => sum + (size ?? 0), 0)
  const free = asked.filter((size) => size === undefined).length
  const rest = total - fixed
  if (rest < -0.5) return null
  if (free === 0) {
    // Nothing to stretch: the last one takes up the slack.
    const sizes = asked.map((size) => size ?? 0)
    sizes[sizes.length - 1] += rest
    return sizes
  }
  return asked.map((size) => size ?? rest / free)
}

/** Checks a spec from outside (an AI's JSON), saying exactly what's wrong and where. */
export function checkSpec(input: unknown): { spec: DesignSpec; errors: [] } | { spec: null; errors: string[] } {
  const errors: string[] = []
  const bad = (path: string, message: string) => errors.push(`${path}: ${message}`)
  if (!isRecord(input)) return { spec: null, errors: ['spec: must be an object like { units: [...] }'] }
  // A lone unit is a design of one.
  const raw = Array.isArray(input.units) ? input : isRecord(input) && Array.isArray(input.sections) ? { units: [input] } : input
  if (!Array.isArray(raw.units) || raw.units.length === 0) bad('units', 'needs at least one unit')
  if (raw.name !== undefined && typeof raw.name !== 'string') bad('name', 'must be text')
  const units = Array.isArray(raw.units) ? raw.units : []
  units.forEach((unit: unknown, u: number) => {
    const at = `units[${u}]`
    if (!isRecord(unit)) return bad(at, 'must be an object')
    for (const key of ['width', 'height'] as const) if (!isLength(unit[key])) bad(`${at}.${key}`, 'must be a length in mm')
    if (unit.depth !== undefined && !isLength(unit.depth)) bad(`${at}.depth`, 'must be a length in mm')
    if (unit.plinth !== undefined && !(typeof unit.plinth === 'number' && unit.plinth >= 0)) bad(`${at}.plinth`, 'must be 0 or a height in mm')
    if (unit.doors !== undefined && !['none', 'hinged', 'sliding'].includes(unit.doors as string)) bad(`${at}.doors`, 'must be "none", "hinged" or "sliding"')
    if (unit.slidingPanels !== undefined && !SLIDING_PANELS.includes(unit.slidingPanels as number)) bad(`${at}.slidingPanels`, 'must be 2, 3 or 4')
    if (!Array.isArray(unit.sections) || unit.sections.length === 0) return bad(`${at}.sections`, 'needs at least one section')
    unit.sections.forEach((section: unknown, s: number) => {
      const sat = `${at}.sections[${s}]`
      if (!isRecord(section)) return bad(sat, 'must be an object')
      if (section.width !== undefined && !isLength(section.width)) bad(`${sat}.width`, 'must be a length in mm')
      if (section.door !== undefined && !['auto', 'none', 'single', 'double'].includes(section.door as string)) bad(`${sat}.door`, 'must be "auto", "none", "single" or "double"')
      if (!Array.isArray(section.zones)) return bad(`${sat}.zones`, 'must be a list, bottom to top (empty for an open bay)')
      section.zones.forEach((zone: unknown, z: number) => {
        const zat = `${sat}.zones[${z}]`
        if (!isRecord(zone)) return bad(zat, 'must be an object')
        if (!['drawers', 'hanging', 'shelves'].includes(zone.type as string)) return bad(`${zat}.type`, 'must be "drawers", "hanging" or "shelves"')
        if (zone.height !== undefined && !isLength(zone.height)) bad(`${zat}.height`, 'must be a length in mm')
        if (zone.type === 'drawers' && !(Number.isInteger(zone.count) && (zone.count as number) >= 1)) bad(`${zat}.count`, 'must be a whole number, 1 or more')
        if (zone.type === 'shelves' && zone.count !== undefined && !(Number.isInteger(zone.count) && (zone.count as number) >= 0)) bad(`${zat}.count`, 'must be a whole number, 0 or more')
      })
    })
  })
  return errors.length > 0 ? { spec: null, errors } : { spec: raw as DesignSpec, errors: [] }
}

/** Every board of a design spec, as a project ready to open, with anything worth a second look. */
export function buildFromSpec(input: unknown): BuildResult {
  const { spec, errors } = checkSpec(input)
  if (!spec) return { ok: false, errors }

  const pieces: Piece[] = []
  const boxes: Box[] = []
  const failures: string[] = []
  const problems: string[] = []
  const t = T.body
  // Each kind's depth follows its unit's, the way a part added by hand does.
  const add = (kind: PieceKind, unitDepth: number, values: Partial<Piece>) => {
    const base = createPiece(kind, newId(), T, unitDepth)
    pieces.push(normalizePiece({ ...base, ...values }, T))
  }

  const total = spec.units.reduce((sum, unit) => sum + unit.width, 0)
  let left = -total / 2
  spec.units.forEach((unit, u) => {
    const at = `units[${u}]`
    const depth = unit.depth ?? DEFAULT_UNIT_DEPTH
    const plinth = unit.plinth ?? 0
    const boxHeight = unit.height - plinth
    const x0 = left
    left += unit.width
    if (boxHeight < 2 * t + 50) return failures.push(`${at}: too low for its plinth`)

    boxes.push({ id: newId(), x: x0, y: plinth, width: unit.width, height: boxHeight, depth, joint: 'between' })
    if (plinth > 0) add('plinth', depth, { x: x0 + t, y: 0, width: unit.width - 2 * t, height: plinth })

    // Bays side by side, a divider between each two.
    const sections = unit.sections
    const insideWidth = unit.width - 2 * t - (sections.length - 1) * t
    const widths = share(insideWidth, sections.map((section) => section.width))
    if (!widths || widths.some((width) => width < 50)) {
      return failures.push(`${at}: sections need ${Math.round(sections.reduce((sum, s) => sum + (s.width ?? 50), 0))} mm inside but the unit has ${Math.round(insideWidth)} mm (unit width minus ${t} mm per side and divider)`)
    }
    const bottom = plinth + t
    const top = plinth + boxHeight - t
    // Where each bay starts inside.
    const starts = widths.map((_, s) => x0 + t + widths.slice(0, s).reduce((sum, w) => sum + w + t, 0))
    sections.forEach((section, s) => {
      if (s > 0) add('divider', depth, { x: starts[s] - t, y: bottom, height: top - bottom })
      fillSection(section, starts[s], widths[s], bottom, top, depth, `${at}.sections[${s}]`)
    })

    if (unit.doors === 'sliding') {
      const panels = unit.slidingPanels ?? Math.min(4, Math.max(2, Math.round(unit.width / 900)))
      add('door', depth, { x: x0, y: plinth, width: unit.width, height: boxHeight, sliding: panels })
    } else if (unit.doors === 'hinged') {
      sections.forEach((section, s) => {
        // A door covers its bay and half of each divider beside it.
        const edge = s === 0 ? x0 : starts[s] - t / 2
        const right = s === sections.length - 1 ? x0 + unit.width : starts[s] + widths[s] + t / 2
        const width = right - edge
        const hasDrawers = section.zones.some((zone) => zone.type === 'drawers')
        const door = section.door ?? 'auto'
        const kind = door === 'auto' ? (hasDrawers ? 'none' : width > SINGLE_DOOR_MAX ? 'double' : 'single') : door
        if (kind !== 'none') {
          add('door', depth, {
            x: edge,
            y: plinth,
            width,
            height: boxHeight,
            ...(kind === 'double' ? { double: true } : { hinge: s < sections.length / 2 ? 'left' : 'right' }),
          })
        }
      })
    }
  })

  function fillSection(section: SectionSpec, x: number, width: number, bottom: number, top: number, depth: number, at: string) {
    const zones = section.zones
    if (zones.length === 0) return
    // A fixed shelf between each two zones; the zones share the rest.
    const free = top - bottom - (zones.length - 1) * t
    const asked = zones.map((zone) => zone.height ?? (zone.type === 'drawers' ? zone.count * DRAWER_HEIGHT : undefined))
    const heights = share(free, asked)
    if (!heights || heights.some((height) => height < 20)) {
      failures.push(`${at}: zones need more height than the ${Math.round(free)} mm inside`)
      return
    }
    let y = bottom
    zones.forEach((zone, z) => {
      const height = heights[z]
      if (z > 0) {
        add('shelf', depth, { x, y, width, fixed: true })
        y += t
      }
      if (zone.type === 'drawers') {
        const each = height / zone.count
        for (let i = 0; i < zone.count; i++) add('drawer', depth, { x, y: y + i * each, width, height: each })
      } else if (zone.type === 'hanging') {
        add('rod', depth, { x, y: y + height - ROD_DROP, width, height: ROD_DIAMETER })
        if (height < MIN_HANGING) problems.push(`${at}.zones[${z}]: only ${Math.round(height)} mm of hanging space`)
      } else {
        const count = zone.count ?? 0
        const gap = (height - count * t) / (count + 1)
        if (gap < 100 && count > 0) problems.push(`${at}.zones[${z}]: shelves only ${Math.round(gap)} mm apart`)
        for (let i = 0; i < count; i++) add('shelf', depth, { x, y: y + (i + 1) * gap + i * t, width })
      }
      y += height
    })
  }

  if (failures.length > 0) return { ok: false, errors: failures }

  const panelled = withBoxPanels(pieces, boxes, T)
  // Adjustable shelves go on the holes drilled for them.
  const placed = panelled.map((piece) =>
    isAdjustable(piece) ? { ...piece, y: snapToHoles(piece, panelled, DEFAULT_HOLE_PITCH) } : piece,
  )
  const unitDepth = Math.max(...spec.units.map((unit) => unit.depth ?? DEFAULT_UNIT_DEPTH))
  const project = toProjectData({ pieces: placed, boxes, thickness: T, unitDepth }, spec.name)
  return { ok: true, project, warnings: [...problems, ...designWarnings(project)] }
}

/** What the app itself would flag in a design: overlapping parts, sagging shelves, drawers that hit a door. */
export function designWarnings(design: Pick<ProjectData, 'pieces' | 'thickness' | 'room'> & { boardMaterials?: ProjectData['boardMaterials'] }): string[] {
  const { pieces, thickness, room } = design
  const name = (id: string) => {
    const piece = pieces.find((p) => p.id === id)
    return piece ? `${pieceLabel(piece)} at x ${Math.round(piece.x)}, y ${Math.round(piece.y)}` : id
  }
  const warnings: string[] = []
  for (const id of findClashes(pieces, thickness, room)) warnings.push(`${name(id)} overlaps another part`)
  for (const [id, { span, max }] of spanWarnings(pieces, thickness, design.boardMaterials ?? {})) {
    warnings.push(`${name(id)} spans ${Math.round(span)} mm, more than ${Math.round(max)} mm, and may sag`)
  }
  for (const id of clearanceWarnings(pieces, thickness).keys()) warnings.push(`${name(id)} is too close behind a door to open`)
  return warnings
}
