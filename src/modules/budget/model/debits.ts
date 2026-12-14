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

/**
 * Où en est le mois affiché : le jour d'aujourd'hui pour le mois en cours, 0 pour un mois à venir (rien n'est passé),
 * `Infinity` pour un mois passé (tout l'est).
 */
export function todayIn(view: { year: number; month: number }, today = new Date()): number {
  const offset = (view.year - today.getFullYear()) * 12 + view.month - today.getMonth()
  return offset > 0 ? 0 : offset < 0 ? Infinity : today.getDate()
}

/**
 * Prochaine dépense datée du mois affiché, à partir de demain : celle du premier jour qui en a une, et parmi
 * plusieurs le même jour, la plus grosse. Rien pour un mois passé.
 */
export function nextDebit(debits: readonly Debit[], view: { year: number; month: number }, today = new Date()): Debit | undefined {
  const from = todayIn(view, today)
  const coming = debits.filter((d) => d.amount < 0 && d.day !== undefined && d.day > from)
  const first = Math.min(...coming.map((d) => d.day!))
  return coming.filter((d) => d.day === first).reduce<Debit | undefined>((big, d) => (!big || d.amount < big.amount ? d : big), undefined)
}

/** Entrées et sorties datées de chaque jour du mois, en valeur absolue ; les dépenses sans date n'y sont pas. */
export type DayTotal = { income: number; expense: number; debits: Debit[] }

export function dayTotals(debits: readonly Debit[], days: number): DayTotal[] {
  const totals = Array.from({ length: days }, (): DayTotal => ({ income: 0, expense: 0, debits: [] }))
  for (const debit of debits) {
    const total = debit.day === undefined ? undefined : totals[debit.day - 1]
    if (!total) continue
    total.debits.push(debit)
    if (debit.amount > 0) total.income = round2(total.income + debit.amount)
    else total.expense = round2(total.expense - debit.amount)
  }
  return totals
}

/** Part de la plus grosse journée, adoucie (racine) : une grosse journée ressort un peu, sans écraser les autres. */
export const barScale = (amount: number, max: number) => (amount > 0 && max > 0 ? Math.sqrt(amount / max) : 0)
