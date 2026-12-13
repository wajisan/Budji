import { round2 } from '../../../shared/lib/format'
import type { OverviewLine } from './overview'
import type { Bill } from './types'

/** Ce qui entre et sort du compte, jour par jour, sur un mois. */

export type Debit = {
  /** Absent : budget sans date, déduit en fin de mois. */
  day?: number
  line: OverviewLine
  /** Signé : positif pour un revenu. */
  amount: number
  /** Ce qu'il reste sur le mois une fois la ligne passée. */
  after: number
}

export const daysInMonth = ({ year, month }: { year: number; month: number }) => new Date(year, month + 1, 0).getDate()

/** Un revenu sans date compte dès le 1er ; une dépense sans date, en fin de mois. */
export function debitSchedule(lines: readonly OverviewLine[], days: number): Debit[] {
  const clamp = (bill: Bill) => (bill.day === undefined ? undefined : Math.min(bill.day, days))
  const rows = lines
    .filter((line) => line.amount !== 0)
    .map((line) => ({ day: line.amount > 0 ? (clamp(line.bill) ?? 1) : clamp(line.bill), line, amount: line.amount }))
  // À jour égal, les revenus passent d'abord.
  rows.sort((a, b) => (a.day ?? days + 1) - (b.day ?? days + 1) || Number(b.amount > 0) - Number(a.amount > 0))
  let rest = 0
  return rows.map((row) => {
    rest = round2(rest + row.amount)
    return { ...row, after: rest }
  })
}

/** Total des dépenses datées : ce qui part tout seul. */
export function automaticTotal(debits: readonly Debit[]): number {
  return round2(debits.filter((d) => d.amount < 0 && d.day !== undefined).reduce((sum, d) => sum - d.amount, 0))
}

/** Prochaine dépense datée du mois affiché ; rien pour un mois passé. */
export function nextDebit(debits: readonly Debit[], view: { year: number; month: number }, today = new Date()): Debit | undefined {
  const offset = (view.year - today.getFullYear()) * 12 + view.month - today.getMonth()
  if (offset < 0) return undefined
  return debits.find((d) => d.amount < 0 && d.day !== undefined && (offset > 0 || d.day >= today.getDate()))
}
