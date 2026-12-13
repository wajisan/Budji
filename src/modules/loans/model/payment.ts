import { buildSchedule } from './schedule'
import type { LoanConfig } from './types'
import { isSameMonth } from './yearMonth'

/** Ce qu'un crédit coûte sur un mois donné (`month` de 0 à 11) : 0 avant la première échéance et après la dernière. */
export function monthPayment(loan: LoanConfig, { year, month }: { year: number; month: number }): number {
  const date = new Date(year, month, 1)
  return buildSchedule(loan).find((row) => isSameMonth(row.date, date))?.total ?? 0
}
