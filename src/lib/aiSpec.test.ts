import { describe, expect, it } from 'vitest'
import { buildFromSpec, checkSpec } from './aiSpec'
import { readProject } from './project'

const wardrobe = {
  name: 'Bedroom wardrobe',
  units: [
    {
      width: 2000,
      height: 2200,
      depth: 600,
      plinth: 80,
      doors: 'hinged',
      sections: [
        { width: 700, zones: [{ type: 'hanging' }, { type: 'shelves', count: 0, height: 300 }] },
        { zones: [{ type: 'drawers', count: 4 }, { type: 'shelves', count: 2 }] },
        { door: 'single', zones: [{ type: 'shelves', count: 5 }] },
      ],
    },
  ],
}

const built = (spec: unknown) => {
  const result = buildFromSpec(spec)
  if (!result.ok) throw new Error(result.errors.join('\n'))
  return result
}

describe('buildFromSpec', () => {
  it('builds a wardrobe that opens as a project, with nothing overlapping', () => {
    const { project, warnings } = built(wardrobe)
    expect(warnings).toEqual([])
    expect(project.name).toBe('Bedroom wardrobe')
    const read = readProject(JSON.parse(JSON.stringify(project)))
    expect(read.ok && read.project.pieces).toEqual(project.pieces)
  })

  it('makes the parts asked for', () => {
    const { project } = built(wardrobe)
    const count = (kind: string, test: (p: (typeof project.pieces)[number]) => boolean = () => true) =>
      project.pieces.filter((p) => p.kind === kind && test(p)).length
    expect(project.boxes).toHaveLength(1)
    expect(count('divider')).toBe(2)
    expect(count('drawer')).toBe(4)
    expect(count('rod')).toBe(1)
    expect(count('plinth')).toBe(1)
    // One fixed shelf between the zones of each of the first two bays.
    expect(count('shelf', (p) => !!p.fixed)).toBe(2)
    expect(count('shelf', (p) => !p.fixed)).toBe(2 + 5)
    // No door over the drawers; the wide hanging bay gets a double, the last a single as asked.
    const doors = project.pieces.filter((p) => p.kind === 'door')
    expect(doors.map((d) => !!d.double)).toEqual([true, false])
  })

  it('fits the bays exactly between the sides and dividers', () => {
    const { project } = built(wardrobe)
    const box = project.boxes[0]
    expect(box).toMatchObject({ x: -1000, y: 80, width: 2000, height: 2120 })
    const rod = project.pieces.find((p) => p.kind === 'rod')!
    expect(rod.x).toBe(-1000 + 18)
    expect(rod.width).toBe(700)
    const doors = project.pieces.filter((p) => p.kind === 'door')
    expect(doors[0].x).toBe(-1000)
    // The last door ends at the unit's right edge.
    expect(doors[1].x + doors[1].width).toBe(1000)
  })

  it('stacks drawers to fill their zone from the bottom', () => {
    const { project } = built(wardrobe)
    const drawers = project.pieces.filter((p) => p.kind === 'drawer').sort((a, b) => a.y - b.y)
    expect(drawers[0].y).toBe(80 + 18)
    for (let i = 1; i < drawers.length; i++) expect(drawers[i].y).toBe(drawers[i - 1].y + drawers[i - 1].height)
  })

  it('accepts a single unit on its own, and sliding doors', () => {
    const { project } = built({ width: 1800, height: 2200, doors: 'sliding', sections: [{ zones: [{ type: 'hanging' }] }, { zones: [{ type: 'shelves', count: 4 }] }] })
    expect(project.pieces.find((p) => p.kind === 'door')).toMatchObject({ sliding: 2, width: 1800 })
  })

  it('puts units side by side, centred', () => {
    const { project } = built({ units: [{ width: 1000, height: 2000, sections: [{ zones: [] }] }, { width: 600, height: 900, depth: 400, sections: [{ zones: [] }] }] })
    expect(project.boxes.map((b) => [b.x, b.width])).toEqual([[-800, 1000], [200, 600]])
    expect(project.unitDepth).toBe(600)
  })

  it('refuses what does not fit, saying where', () => {
    const result = buildFromSpec({ units: [{ width: 1000, height: 2000, sections: [{ width: 800, zones: [] }, { width: 800, zones: [] }] }] })
    expect(result.ok).toBe(false)
    expect(!result.ok && result.errors[0]).toMatch(/^units\[0\]: sections need/)
  })

  it('warns about what the app would flag', () => {
    const { warnings } = built({ width: 1400, height: 2000, sections: [{ zones: [{ type: 'shelves', count: 3 }] }] })
    expect(warnings.some((w) => w.includes('may sag'))).toBe(true)
  })
})

describe('checkSpec', () => {
  it('lists every mistake with its path', () => {
    const { errors } = checkSpec({ units: [{ width: -1, height: 'tall', doors: 'barn', sections: [{ zones: [{ type: 'drawers' }, { type: 'boxes' }] }] }] })
    expect(errors).toEqual([
      'units[0].width: must be a length in mm',
      'units[0].height: must be a length in mm',
      'units[0].doors: must be "none", "hinged" or "sliding"',
      'units[0].sections[0].zones[0].count: must be a whole number, 1 or more',
      'units[0].sections[0].zones[1].type: must be "drawers", "hanging" or "shelves"',
    ])
  })

  it('refuses something that is not a spec', () => {
    expect(checkSpec(null).errors).toHaveLength(1)
    expect(checkSpec({ units: [] }).errors).toEqual(['units: needs at least one unit'])
  })
})
