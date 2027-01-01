import { MAIN_CALENDAR } from '../../../shared/lib/calendar'
import { round2 } from '../../../shared/lib/format'
import { resolveShares } from './shares'
import type { Bill, Notebook } from './types'

/**
 * Montants qui dépendent du mois affiché : lignes au TJM, lignes liées à un crédit, et pourcentages de l'une d'elles.
 * Partagé avec le serveur (MCP) : ni React ni stockage ici.
 */

export type MonthSources = {
  /** Mois affiché, de 0 à 11. */
  month: number
  /** Jours travaillés d'un calendrier du CRA. */
  daysOf: (calendar: string) => number
  /** Nom et mensualité d'un crédit ; `undefined` s'il n'existe plus. */
  loanOf: (id: string) => { name: string; payment: number; day?: number } | undefined
}

export const dependsOnMonth = (bill: Bill) =>
  bill.period === 'day' || bill.period === 'loan' || bill.daily !== undefined || bill.linked !== undefined

/** Les mêmes carnets, chiffrés pour un mois ; ceux qui n'en dépendent pas sont rendus tels quels. */
export function resolveMonth(all: Notebook[], sources: MonthSources): Notebook[] {
  const resolved = all.map((notebook) => {
    if (!notebook.bills.some(dependsOnMonth)) return notebook
    return { ...notebook, bills: notebook.bills.map((bill) => resolveBill(bill, sources)) }
  })
  return resolveShares(resolved)
}

function resolveBill(bill: Bill, { daysOf, loanOf }: MonthSources): Bill {
  if (bill.period === 'day') {
    // Les cotisations enregistrées sont gardées, mais plus déduites : elles reviendront plus tard.
    const { period: _period, calendar = MAIN_CALENDAR, charges: _charges, ...rest } = bill
    const days = daysOf(calendar)
    const value = round2(bill.value * days)
    return { ...rest, value, ...(value === 0 ? { kind: 'income' as const } : {}), daily: { tjm: bill.value, days, calendar } }
  }
  if (bill.period === 'loan' && bill.loan) {
    const { period: _period, loan: id, ...rest } = bill
    const loan = loanOf(id)
    const value = loan?.payment ? -loan.payment : 0
    const day = bill.day ?? loan?.day
    return { ...rest, ...(day ? { day } : {}), label: bill.label || loan?.name || 'Crédit supprimé', value, kind: 'expense', linked: { id, name: loan?.name } }
  }
  return bill
}
