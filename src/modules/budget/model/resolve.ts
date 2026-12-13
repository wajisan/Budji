import { MAIN_CALENDAR } from '../../cra'
import { round2 } from '../../../shared/lib/format'
import type { Bill, Notebook } from './types'

/** Montants qui dépendent du mois affiché : lignes au TJM, liées à un crédit ou à échéance. */

export type MonthSources = {
  /** Mois affiché, de 0 à 11. */
  month: number
  /** Jours travaillés d'un calendrier du CRA. */
  daysOf: (calendar: string) => number
  /** Nom et mensualité d'un crédit ; `undefined` s'il n'existe plus. */
  loanOf: (id: string) => { name: string; payment: number; day?: number } | undefined
}

export const dependsOnMonth = (bill: Bill) => bill.period === 'day' ||
  bill.period === 'loan' ||
  bill.due !== undefined ||
  bill.daily !== undefined ||
  bill.linked !== undefined ||
  bill.scheduled !== undefined

/** Les mêmes carnets, chiffrés pour un mois ; ceux qui n'en dépendent pas sont rendus tels quels. */
export function resolveMonth(all: Notebook[], sources: MonthSources): Notebook[] {
  return all.map((notebook) => {
    if (!notebook.bills.some(dependsOnMonth)) return notebook
    return { ...notebook, bills: notebook.bills.map((bill) => resolveBill(bill, sources)) }
  })
}

function resolveBill(bill: Bill, { month, daysOf, loanOf }: MonthSources): Bill {
  if (bill.due !== undefined && (bill.period === 'quarter' || bill.period === 'year')) {
    const { period, due, ...rest } = bill
    const falls = period === 'year' ? month + 1 === due : (month + 1 - due + 12) % 3 === 0
    const value = falls ? bill.value : 0
    const kind = value === 0 ? { kind: bill.value > 0 ? ('income' as const) : ('expense' as const) } : {}
    return { ...rest, value, ...kind, scheduled: { period, due, amount: Math.abs(bill.value) } }
  }
  if (bill.period === 'day') {
    const { period: _period, calendar = MAIN_CALENDAR, charges = 0, ...rest } = bill
    const days = daysOf(calendar)
    const value = round2(bill.value * days * (1 - charges / 100))
    return { ...rest, value, ...(value === 0 ? { kind: 'income' as const } : {}), daily: { tjm: bill.value, days, charges, calendar } }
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
