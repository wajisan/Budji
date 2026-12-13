import { ensureSeeded, workedDays } from './days'
import type { CraDays, CraState, MonthView } from './types'

/** Identifiant du calendrier de l'onglet CRA. */
export const MAIN_CALENDAR = 'main'

const EMPTY: CraDays = { presence: [], absences: [], seeded: [] }

export function pickCalendar(state: CraState, id: string): CraDays {
  if (id !== MAIN_CALENDAR) return state.others?.[id] ?? EMPTY
  const { others: _others, ...main } = state
  return main
}

export function putCalendar(state: CraState, id: string, days: CraDays): CraState {
  if (id === MAIN_CALENDAR) return state.others ? { ...days, others: state.others } : days
  return { ...state, others: { ...state.others, [id]: days } }
}

/** Jours travaillés d'un mois ; un mois jamais ouvert compte tous ses jours ouvrés. */
export function monthWorkedDays(state: CraState, id: string, view: MonthView): number {
  return workedDays(ensureSeeded(pickCalendar(state, id), view), view)
}
