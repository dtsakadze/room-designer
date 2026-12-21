import { type RefObject, useLayoutEffect, useRef, useState } from 'react'
import type { Piece, Room, Wall } from '../types'
import { WALL_LABELS, activeWalls } from '../lib/room'
import { CutListPanel } from '../ui/CutListPanel'
import { ShortcutsPanel } from '../ui/ShortcutsPanel'
import { MEASURE_SHORTCUT } from '../ui/shortcuts'
import { ExportViewMenu } from './ExportViewMenu'
import { VIEWS, type ViewName } from './views'
import { useMenu } from '../ui/useMenu'

/**
 * The buttons along the bottom of the canvas: show or hide doors, measure,
 * export and fit the view, and open the cut list or the shortcuts, which
 * float in the same corner, so one at a time.
 */
export function CanvasTools({
  viewName,
  hasDoors,
  showDoors,
  onToggleDoors,
  measuring,
  onToggleMeasuring,
  shown,
  caption,
  fileName,
  onFit,
}: {
  viewName: ViewName
  hasDoors: boolean
  showDoors: boolean
  onToggleDoors: () => void
  measuring: boolean
  onToggleMeasuring: () => void
  /** What the view draws, to export. */
  shown: Piece[]
  /** Under an exported drawing: the project, the view and the units. */
  caption: string
  fileName: string
  onFit: () => void
}) {
  const [panel, setPanel] = useState<'cut-list' | 'shortcuts' | null>(null)
  const toggle = (which: 'cut-list' | 'shortcuts') => setPanel((open) => (open === which ? null : which))
  const flat = viewName !== '3d'

  return (
    <>
      <div className="canvas-tools">
        {hasDoors && (
          <button type="button" className="ghost-button" onClick={onToggleDoors} title="Doors stay in the cut list while hidden">
            {showDoors ? 'Hide doors' : 'Show doors'}
          </button>
        )}
        {flat && (
          <button
            type="button"
            className="ghost-button"
            aria-pressed={measuring}
            onClick={onToggleMeasuring}
            title={`Measure between two points (${MEASURE_SHORTCUT})`}
          >
            Measure <kbd>{MEASURE_SHORTCUT}</kbd>
          </button>
        )}
        {flat && <ExportViewMenu pieces={shown} view={viewName} caption={caption} fileName={fileName} />}
        {flat && (
          <button type="button" className="ghost-button" onClick={onFit}>
            Fit view
          </button>
        )}
        <button type="button" className="ghost-button" aria-pressed={panel === 'cut-list'} onClick={() => toggle('cut-list')}>
          Cut list
        </button>
        <button
          type="button"
          className="ghost-button shortcuts-button"
          aria-pressed={panel === 'shortcuts'}
          onClick={() => toggle('shortcuts')}
        >
          Shortcuts
        </button>
      </div>

      {panel === 'cut-list' && <CutListPanel onClose={() => setPanel(null)} />}
      {panel === 'shortcuts' && <ShortcutsPanel onClose={() => setPanel(null)} />}
    </>
  )
}

/**
 * The view switch along the top of the canvas and, in a room with more than
 * one wall, the wall switch beside it for the views that show one wall.
 */
export function ViewSwitchers({
  viewName,
  onView,
  room,
  activeWall,
  onWall,
}: {
  viewName: ViewName
  onView: (name: ViewName) => void
  room: Room
  activeWall: Wall
  onWall: (wall: Wall) => void
}) {
  // Only there when the room has more than one wall, so a single unit looks as before.
  const walls = activeWalls(room)
  const views = useRef<HTMLDivElement>(null)
  const compact = useCompactViews(views)
  return (
    <>
      {walls.length > 1 && viewName !== 'top' && viewName !== '3d' && (
        <div className="view-switcher wall-switcher" role="group" aria-label="Wall">
          {walls.map((wall) => (
            <button
              key={wall}
              type="button"
              className="ghost-button"
              aria-pressed={activeWall === wall}
              onClick={() => onWall(wall)}
            >
              {WALL_LABELS[wall]}
            </button>
          ))}
        </div>
      )}

      <div className="view-switcher" role="group" aria-label="View" ref={views}>
        {compact ? (
          <ViewMenu viewName={viewName} onView={onView} />
        ) : (
          VIEWS.map(({ name, label }) => (
            <button
              key={name}
              type="button"
              className="ghost-button"
              aria-pressed={viewName === name}
              onClick={() => onView(name)}
            >
              {label}
            </button>
          ))
        )}
      </div>
    </>
  )
}

/**
 * Whether the row of view buttons would run into the edit buttons on the
 * other side of the canvas, so it should shrink to a dropdown. The row's full
 * width is measured while it shows, since the dropdown can't tell it.
 */
function useCompactViews(views: RefObject<HTMLDivElement | null>) {
  const [compact, setCompact] = useState(false)
  const fullWidth = useRef(0)
  const compactNow = useRef(false)
  useLayoutEffect(() => {
    const own = views.current
    const viewport = own?.parentElement
    const history = viewport?.querySelector<HTMLElement>('.history-tools')
    if (!own || !viewport || !history) return
    const check = () => {
      if (!compactNow.current) fullWidth.current = own.offsetWidth
      // Room between the edit buttons and the far edge, with a margin each side and between.
      const room = viewport.clientWidth - history.offsetWidth - 3 * MARGIN
      compactNow.current = fullWidth.current > room
      setCompact(compactNow.current)
    }
    check()
    const observer = new ResizeObserver(check)
    observer.observe(viewport)
    observer.observe(history)
    return () => observer.disconnect()
  }, [views])
  return compact
}

/** Space the floating toolbars keep from the canvas edges and each other, in px. */
const MARGIN = 16

/** The view switch as one button that opens the list of views, for when the row of buttons doesn't fit. */
function ViewMenu({ viewName, onView }: { viewName: ViewName; onView: (name: ViewName) => void }) {
  const { open, setOpen, ref } = useMenu<HTMLDivElement>()
  const current = VIEWS.find(({ name }) => name === viewName)
  return (
    <div className="view-menu" ref={ref}>
      <button
        type="button"
        className="ghost-button view-menu-button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`View: ${current?.label ?? ''}`}
        onClick={() => setOpen(!open)}
      >
        {current?.label}
        <svg viewBox="0 0 12 12" width="10" height="10" aria-hidden>
          <path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <div className="view-menu-list" role="menu" aria-label="View">
          {VIEWS.map(({ name, label }) => (
            <button
              key={name}
              type="button"
              role="menuitemradio"
              aria-checked={name === viewName}
              onClick={() => {
                setOpen(false)
                onView(name)
              }}
            >
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
