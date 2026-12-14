import { useCallback, useEffect, useMemo } from 'react'
import { businessDaysInMonth } from './businessDays'
import { pickCalendar, putCalendar } from './calendars'
import { currentMonth, sameMonth, shiftMonth } from './dates'
import { ensureSeeded, paintSpan, resetMonth, workedDays } from './days'
import { craStore } from './storage'
import type { CraDays, DateKey, Mode, MonthView, StrokeOp } from './types'

/**
 * État d'un calendrier affiché. Tous les jours ouvrés sont travaillés de base : toucher un jour le raye (congé),
 * le toucher à nouveau le rétablit. Le mois vient de l'appelant.
 */
export function useCra(calendarId: string, view: MonthView, onViewChange: (view: MonthView) => void) {
  const state = craStore.use()
  const days = useMemo(() => pickCalendar(state, calendarId), [state, calendarId])
  const mode: Mode = 'absence'

  const change = useCallback(
    (next: (days: CraDays) => CraDays) =>
      craStore.set((current) => {
        const before = pickCalendar(current, calendarId)
        const after = next(before)
        // Comparer avant d'écrire : le calendrier principal est reconstruit à chaque lecture.
        return after === before ? current : putCalendar(current, calendarId, after)
      }),
    [calendarId],
  )

  // Chaque mois affiché est pré-rempli à sa première visite.
  useEffect(() => change((d) => ensureSeeded(d, view)), [view, change])

  const shift = useCallback((delta: number) => onViewChange(shiftMonth(view, delta)), [view, onViewChange])
  const today = useCallback(() => onViewChange(currentMonth()), [onViewChange])
  const reset = useCallback(() => change((d) => resetMonth(d, view)), [view, change])
  const paint = useCallback(
    (base: CraDays, anchor: DateKey, end: DateKey, op: StrokeOp, strokeMode: Mode) => change(() => paintSpan(base, anchor, end, op, strokeMode)),
    [change],
  )

  return {
    days,
    mode,
    isCurrentMonth: sameMonth(view, currentMonth()),
    worked: workedDays(days, view),
    total: businessDaysInMonth(view).length,
    shift,
    today,
    reset,
    paint,
  }
}
