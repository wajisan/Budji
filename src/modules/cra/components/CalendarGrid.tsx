import { memo, useCallback, useEffect, useMemo, useRef } from 'react'
import { isBusinessDay } from '../model/businessDays'
import { strokeOpFor } from '../model/days'
import type { CraDays, DateKey, Mode, StrokeOp } from '../model/types'

export type PaintHandler = (base: CraDays, anchor: DateKey, end: DateKey, op: StrokeOp, mode: Mode) => void

type Props = {
  cells: readonly (DateKey | null)[]
  days: CraDays
  mode: Mode
  onPaint: PaintHandler
}

/** Trait en cours : on repart toujours de l'état d'avant le trait, pour qu'un retour en arrière efface. */
type Stroke = { base: CraDays; anchor: DateKey; op: StrokeOp; mode: Mode }

const WEEKDAYS = ['L', 'M', 'M', 'J', 'V', 'S', 'D']

export function CalendarGrid({ cells, days, mode, onPaint }: Props) {
  const stroke = useStroke(onPaint)
  const presence = useMemo(() => new Set(days.presence), [days.presence])
  const absences = useMemo(() => new Set(days.absences), [days.absences])
  const edges = useMemo(() => edgeKeys(cells), [cells])
  const firstIndex = cells.findIndex((key) => key !== null)

  // Lu au début d'un trait seulement : une ref garde `start` stable, et `Day` ne re-rend que s'il change d'état.
  const latest = useRef({ days, mode, onPaint })
  useEffect(() => {
    latest.current = { days, mode, onPaint }
  })
  const start = useCallback(
    (key: DateKey) => {
      if (!isBusinessDay(key)) return
      const { days, mode, onPaint } = latest.current
      stroke.current = { base: days, anchor: key, op: strokeOpFor(days, key, mode), mode }
      paintTo(stroke.current, key, onPaint)
    },
    [stroke],
  )

  return (
    <div className="grid">
      {WEEKDAYS.map((label, index) => (
        <span key={index} className="weekday">{label}</span>
      ))}
      {cells.map((key, index) =>
        key ? (
          <Day key={key} dateKey={key} present={presence.has(key) && !absences.has(key)} absent={absences.has(key)} onStart={start} />
        ) : (
          // Cases vides : on peut y finir un trait, il s'arrête au premier ou dernier jour ouvré.
          <span key={`e-${index}`} className="day empty" data-edge-key={(index < firstIndex ? edges.first : edges.last) ?? undefined} />
        ),
      )}
    </div>
  )
}

const Day = memo(function Day({ dateKey, present, absent, onStart }: { dateKey: DateKey; present: boolean; absent: boolean; onStart: (key: DateKey) => void }) {
  const off = !isBusinessDay(dateKey)
  const className = ['day', off && 'off', !off && present && 'present', !off && absent && 'absent'].filter(Boolean).join(' ')
  return (
    <button type="button" data-date={dateKey} className={className} disabled={off} aria-pressed={!off && (present || absent)} aria-label={dateKey} onPointerDown={() => onStart(dateKey)}>
      {Number(dateKey.slice(8))}
    </button>
  )
})

/** Suit le pointeur sur toute la fenêtre pendant un trait. */
function useStroke(onPaint: PaintHandler) {
  const stroke = useRef<Stroke | null>(null)
  const paint = useRef(onPaint)
  useEffect(() => {
    paint.current = onPaint
  })
  useEffect(() => {
    const move = (event: PointerEvent) => {
      if (!stroke.current || event.buttons !== 1) return
      const key = businessDayAt(event.clientX, event.clientY)
      if (key) paintTo(stroke.current, key, paint.current)
    }
    const up = (event: PointerEvent) => {
      const current = stroke.current
      stroke.current = null
      const key = current && businessDayAt(event.clientX, event.clientY)
      if (current && key) paintTo(current, key, paint.current)
    }
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
    }
  }, [])
  return stroke
}

function paintTo(stroke: Stroke, key: DateKey, onPaint: PaintHandler) {
  onPaint(stroke.base, stroke.anchor, key, stroke.op, stroke.mode)
}

function businessDayAt(x: number, y: number): DateKey | null {
  const key = document.elementFromPoint(x, y)?.closest('[data-date]')?.getAttribute('data-date')
  if (key) return isBusinessDay(key) ? key : null
  return edgeKeyAt(x, y)
}

// Les cases vides sont `visibility: hidden` : elles échappent à elementFromPoint, on teste leur rectangle.
function edgeKeyAt(x: number, y: number): DateKey | null {
  for (const cell of document.querySelectorAll<HTMLElement>('[data-edge-key]')) {
    const r = cell.getBoundingClientRect()
    if (x >= r.left && x <= r.right && y >= r.top && y <= r.bottom) return cell.dataset.edgeKey ?? null
  }
  return null
}

function edgeKeys(cells: readonly (DateKey | null)[]) {
  const days = cells.filter((key): key is DateKey => key !== null && isBusinessDay(key))
  return { first: days[0] ?? null, last: days[days.length - 1] ?? null }
}
