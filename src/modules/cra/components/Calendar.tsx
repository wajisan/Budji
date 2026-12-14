import { useMemo, useRef, type PointerEvent } from 'react'
import { buildMonthCells, monthLabel } from '../model/dates'
import type { CraDays, Mode, MonthView } from '../model/types'
import { CalendarGrid, type PaintHandler } from './CalendarGrid'
import { MonthNav } from './MonthNav'

type Props = {
  view: MonthView
  days: CraDays
  mode: Mode
  isCurrentMonth: boolean
  canReset: boolean
  onShift: (delta: number) => void
  onToday: () => void
  onReset: () => void
  onPaint: PaintHandler
}

export function Calendar(props: Props) {
  const swipe = useSwipeMonth(props.onShift)
  const cells = useMemo(() => buildMonthCells(props.view), [props.view])
  return (
    <section className="calendar" {...swipe}>
      <MonthNav
        label={monthLabel(props.view)}
        isCurrentMonth={props.isCurrentMonth}
        canReset={props.canReset}
        onPrev={() => props.onShift(-1)}
        onNext={() => props.onShift(1)}
        onToday={props.onToday}
        onReset={props.onReset}
      />
      <CalendarGrid cells={cells} days={props.days} mode={props.mode} onPaint={props.onPaint} />
    </section>
  )
}

const SWIPE_DISTANCE = 50
const SWIPE_MAX_MS = 600

/** Balayage horizontal hors des jours ouvrés (qui, eux, se peignent) : mois précédent ou suivant. */
function useSwipeMonth(onShift: (delta: number) => void) {
  const start = useRef<{ x: number; y: number; time: number } | null>(null)
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      const onBusinessDay = (event.target as Element).closest('[data-date]:not(.off)')
      start.current = onBusinessDay ? null : { x: event.clientX, y: event.clientY, time: event.timeStamp }
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      const from = start.current
      start.current = null
      if (!from || event.timeStamp - from.time > SWIPE_MAX_MS) return
      const dx = event.clientX - from.x
      const dy = event.clientY - from.y
      if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * 1.5) return
      onShift(dx < 0 ? 1 : -1)
    },
    onPointerCancel: () => {
      start.current = null
    },
  }
}
