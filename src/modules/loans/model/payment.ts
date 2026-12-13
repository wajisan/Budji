import { round2 } from '../../../shared/lib/format'
import { parseAmount } from './parse'
import { buildSchedule } from './schedule'
import type { Loan, LoanConfig } from './types'
import { isSameMonth } from './yearMonth'

/** Assurance mensuelle ; 0 si vide ou illisible. */
export function monthlyInsurance({ assurance }: Pick<Loan, 'assurance'>): number {
  const n = parseAmount(assurance ?? '')
  return n > 0 ? round2(n) : 0
}

/** Jour de prélèvement, s'il est renseigné. */
export function paymentDay({ jour }: Pick<Loan, 'jour'>): number | undefined {
  const n = Number(jour)
  return Number.isInteger(n) && n >= 1 && n <= 31 ? n : undefined
}

/**
 * Ce qu'un crédit coûte sur un mois donné (`month` de 0 à 11), assurance comprise :
 * 0 avant la première échéance et après la dernière.
 */
export function monthPayment(loan: LoanConfig & Pick<Loan, 'assurance'>, { year, month }: { year: number; month: number }): number {
  const date = new Date(year, month, 1)
  const row = buildSchedule(loan).find((r) => isSameMonth(r.date, date))
  return row ? round2(row.total + monthlyInsurance(loan)) : 0
}
