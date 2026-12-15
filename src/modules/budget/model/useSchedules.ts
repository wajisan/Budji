import { shiftMonth, type MonthView } from '../../cra'
import { debitSchedule, type Schedules } from './debits'
import { overview } from './overview'
import { useEntityResolved } from './useEntity'

/** Échéanciers d'un dossier de l'entité ouverte (sa racine par défaut) : le mois affiché et ses deux voisins. */
export function useSchedules(view: MonthView, folderId?: string): Schedules {
  const before = shiftMonth(view, -1)
  const after = shiftMonth(view, 1)
  const previous = useEntityResolved(before)
  const current = useEntityResolved(view)
  const next = useEntityResolved(after)
  return {
    previous: debitSchedule(overview(previous, folderId).lines, before),
    current: debitSchedule(overview(current, folderId).lines, view),
    next: debitSchedule(overview(next, folderId).lines, after),
  }
}
