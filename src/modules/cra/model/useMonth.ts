import { useEffect, useState } from 'react'
import { currentMonth, sameMonth } from './dates'
import type { MonthView } from './types'

/** Mois affiché : non persisté, toujours le mois en cours à l'ouverture. */
export function useMonth() {
  const [view, setView] = useState<MonthView>(currentMonth)
  useEffect(() => followCalendarMonth(() => setView(currentMonth())), [])
  return [view, setView] as const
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
