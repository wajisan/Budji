import { useCallback, useEffect, useState } from 'react'
import { businessDaysInMonth } from './businessDays'
import { currentMonth, sameMonth, shiftMonth } from './dates'
import { ensureSeeded, isMonthBlank, paintSpan, sweepMonth, workedDays } from './days'
import { craStore } from './storage'
import type { CraDays, DateKey, Mode, MonthView, StrokeOp } from './types'

/** État de l'écran CRA : mois affiché (non persisté, toujours le mois en cours à l'ouverture), pinceau et jours. */
export function useCra() {
  const days = craStore.use()
  const [view, setView] = useState<MonthView>(currentMonth)
  const [mode, setMode] = useState<Mode>('absence')

  // Chaque mois affiché est pré-rempli à sa première visite.
  useEffect(() => craStore.set((d) => ensureSeeded(d, view)), [view])
  useEffect(() => followCalendarMonth(() => setView(currentMonth())), [])

  const shift = useCallback((delta: number) => setView((v) => shiftMonth(v, delta)), [])
  const today = useCallback(() => setView(currentMonth()), [])
  const sweep = useCallback(() => craStore.set((d) => sweepMonth(d, view)), [view])
  const paint = useCallback(
    (base: CraDays, anchor: DateKey, end: DateKey, op: StrokeOp, strokeMode: Mode) => craStore.set(paintSpan(base, anchor, end, op, strokeMode)),
    [],
  )

  return {
    days,
    view,
    mode,
    setMode,
    isCurrentMonth: sameMonth(view, currentMonth()),
    blank: isMonthBlank(days, view),
    worked: workedDays(days, view),
    total: businessDaysInMonth(view).length,
    shift,
    today,
    sweep,
    paint,
  }
}

// Une PWA peut rester en mémoire des semaines : au retour au premier plan, on suit le mois réel s'il a changé.
function followCalendarMonth(onMonthChange: () => void): () => void {
  let seen = currentMonth()
  const check = () => {
    if (document.visibilityState !== 'visible') return
    const now = currentMonth()
    if (sameMonth(now, seen)) return
    seen = now
    onMonthChange()
  }
  document.addEventListener('visibilitychange', check)
  window.addEventListener('focus', check)
  return () => {
    document.removeEventListener('visibilitychange', check)
    window.removeEventListener('focus', check)
  }
}
