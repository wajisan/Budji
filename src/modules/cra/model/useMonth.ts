import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { currentMonth, sameMonth } from './dates'
import type { MonthView } from './types'

/**
 * Mois affiché, commun à tous les écrans. Non persisté : `null` = mois en cours, celui
 * de l'ouverture.
 */
let chosen: MonthView | null = null
const listeners = new Set<() => void>()

function choose(next: MonthView | null): void {
  chosen = next && sameMonth(next, currentMonth()) ? null : next
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useMonth() {
  const picked = useSyncExternalStore(subscribe, () => chosen)
  const [now, setNow] = useState(currentMonth)
  useEffect(
    () =>
      followCalendarMonth(() => {
        setNow(currentMonth())
        choose(null)
      }),
    [],
  )
  const setView = useCallback((next: MonthView) => choose(next), [])
  return [picked ?? now, setView] as const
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
