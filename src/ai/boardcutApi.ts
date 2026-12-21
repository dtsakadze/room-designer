import { type DesignSpec, buildFromSpec, designWarnings } from '../lib/aiSpec'
import { cutListReport } from '../lib/cutListReport'
import { pieceLabel } from '../lib/defaults'
import { freeName } from '../lib/names'
import { type ProjectData, readProject, toProjectData } from '../lib/project'
import { useDesignStore } from '../store/useDesignStore'
import { useProjectsStore } from '../store/useProjectsStore'

/*
 * `window.boardcut`: what an AI agent driving the page in a browser calls to
 * build and read designs, so it never has to drag parts around. Every change
 * goes through the stores like a click does, so it autosaves and undoes as one
 * step. Results are plain JSON, and mistakes come back as `errors` rather than
 * thrown, so the agent can read them and try again. Documented for agents in
 * public/ai/skill.md; keep the two in step.
 */

type Result = { ok: true; project: string; parts: number; warnings: string[] } | { ok: false; errors: string[] }

export const skillUrl = () => new URL(`${import.meta.env.BASE_URL}ai/skill.md`, location.origin).href

const currentName = () => {
  const { currentId, projects } = useProjectsStore.getState()
  return projects.find((project) => project.id === currentId)?.name ?? ''
}

const openDesign = (): ProjectData => toProjectData(useDesignStore.getState(), currentName())

const done = (warnings: string[]): Result => ({
  ok: true,
  project: currentName(),
  parts: useDesignStore.getState().pieces.length,
  warnings,
})

export const boardcutApi = {
  /** Where the instructions for agents are. */
  help: () => `Boardcut page API. Read ${skillUrl()} for how to use it.`,

  /**
   * Builds a design from a spec (see the skill). By default as a new project,
   * so nothing the person made is touched; with `replace`, over the open one,
   * as one undoable step.
   */
  async build(spec: DesignSpec, options: { replace?: boolean } = {}): Promise<Result> {
    const result = buildFromSpec(spec)
    if (!result.ok) return result
    if (options.replace) {
      useDesignStore.getState().replaceDesign(result.project)
      return done(result.warnings)
    }
    const projects = useProjectsStore.getState()
    const before = projects.currentId
    const names = projects.projects.map((project) => project.name)
    await projects.createProject({ name: freeName(spec.name?.trim() || 'AI design', names), design: result.project })
    if (useProjectsStore.getState().currentId === before) {
      return { ok: false, errors: ['Could not create a project: browser storage is unavailable (private window?)'] }
    }
    return done(result.warnings)
  },

  /** The open project in the save format: every part in mm, with its id. */
  getDesign: () => openDesign(),

  /**
   * Replaces the open project's design with an edited copy of `getDesign()`,
   * for changes a spec can't say (moving one shelf, a colour). One undo step.
   */
  setDesign(design: unknown): Result {
    const read = readProject(design)
    if (!read.ok) {
      return { ok: false, errors: [read.problem === 'newer' ? 'formatVersion is newer than this app' : 'Not a valid design: start from getDesign() and change only what you need'] }
    }
    useDesignStore.getState().replaceDesign(read.project)
    return done(designWarnings(read.project))
  },

  /** What the app flags in the open design: overlaps, sagging shelves, drawers that hit a door. */
  check: () => designWarnings(openDesign()),

  /** The boards to cut for the open design, in mm. */
  cutList() {
    const report = cutListReport(useDesignStore.getState(), false)
    return {
      boards: report.whole.groups.flatMap((group) =>
        group.rows.map((row) => ({
          part: row.label,
          board: row.board,
          quantity: row.quantity,
          length: row.length,
          width: row.width,
          thickness: row.thickness,
        })),
      ),
      totals: report.totals,
    }
  },

  /** The open design's parts in short, for a quick look without the whole save. */
  summary() {
    const { pieces, boxes } = useDesignStore.getState()
    return {
      project: currentName(),
      units: boxes.map(({ x, y, width, height, depth }) => ({ x, y, width, height, depth })),
      parts: pieces
        .filter((piece) => !piece.boxId)
        .map((piece) => ({ id: piece.id, part: pieceLabel(piece), x: piece.x, y: piece.y, width: piece.width, height: piece.height })),
    }
  },

  undo: () => useDesignStore.getState().undo(),
  redo: () => useDesignStore.getState().redo(),
}

declare global {
  interface Window {
    boardcut?: typeof boardcutApi
  }
}

export function installBoardcutApi() {
  window.boardcut = boardcutApi
}
