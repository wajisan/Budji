import { MAIN_CALENDAR } from '../../cra'
import { newId } from '../../../shared/lib/ids'
import type { Bill, Notebook } from './types'

/** Lignes au TJM : montant du mois = TJM × jours travaillés de leur calendrier, moins les cotisations. */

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
