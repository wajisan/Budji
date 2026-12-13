import { MAIN_CALENDAR } from '../../cra'
import { round2 } from '../../../shared/lib/format'
import { newId } from '../../../shared/lib/ids'
import type { Bill, Notebook } from './types'

/** Lignes au TJM : montant du mois = TJM × jours travaillés de leur calendrier, moins les cotisations. */

export const isDaily = (bill: Bill) => bill.period === 'day' || bill.daily !== undefined

/** Les mêmes carnets, lignes au TJM chiffrées pour un mois ; ceux qui n'en ont pas sont rendus tels quels. */
export function resolveMonth(all: Notebook[], daysOf: (calendar: string) => number): Notebook[] {
  return all.map((notebook) => {
    if (!notebook.bills.some((bill) => bill.period === 'day')) return notebook
    return { ...notebook, bills: notebook.bills.map((bill) => (bill.period === 'day' ? resolveBill(bill, daysOf) : bill)) }
  })
}

function resolveBill(bill: Bill, daysOf: (calendar: string) => number): Bill {
  const { period: _period, calendar = MAIN_CALENDAR, charges = 0, ...rest } = bill
  const days = daysOf(calendar)
  const value = round2(bill.value * days * (1 - charges / 100))
  return { ...rest, value, ...(value === 0 ? { kind: 'income' as const } : {}), daily: { tjm: bill.value, days, charges, calendar } }
}

/**
 * Donne un calendrier aux nouvelles lignes au TJM d'un carnet : le calendrier de l'onglet CRA
 * à la première, un calendrier à part aux suivantes.
 */
export function assignCalendars(all: readonly Notebook[], id: string, bills: readonly Bill[]): Bill[] {
  const others = all.filter((n) => n.id !== id).flatMap((n) => n.bills)
  let mainTaken = [...others, ...bills].some((bill) => bill.period === 'day' && bill.calendar === MAIN_CALENDAR)
  return bills.map((bill) => {
    if (bill.period !== 'day' || bill.calendar) return bill
    const calendar = mainTaken ? newId('calendar') : MAIN_CALENDAR
    mainTaken = true
    return { ...bill, calendar }
  })
}
