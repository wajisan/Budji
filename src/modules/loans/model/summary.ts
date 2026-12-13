import { round2 } from '../../../shared/lib/format'
import { parseAmount } from './parse'
import type { EarlyRepayment, SavingsPlan, ScheduleRow } from './types'
import { isSameMonth, monthsBetween, yearMonthStart } from './yearMonth'

const startOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1)

/**
 * Échéance du mois en cours. Crédit pas encore commencé : la première ;
 * crédit terminé : la dernière.
 */
export function currentRow(rows: readonly ScheduleRow[], now = new Date()): ScheduleRow | undefined {
  if (rows.length === 0) return undefined
  const match = rows.find((row) => isSameMonth(row.date, now))
  if (match) return match
  return rows[0].date > startOfMonth(now) ? rows[0] : rows[rows.length - 1]
}

/** Échéances restantes, celle du mois en cours comprise. */
export function remainingRows(rows: readonly ScheduleRow[], from: ScheduleRow | undefined, until?: number): ScheduleRow[] {
  if (!from) return []
  return rows.filter((row) => row.mois >= from.mois && (until === undefined || row.mois <= until))
}

export function sumPayments(rows: readonly ScheduleRow[]): number {
  return round2(rows.reduce((sum, row) => sum + row.total, 0))
}

export function sumInterests(rows: readonly ScheduleRow[]): number {
  return round2(rows.reduce((sum, row) => sum + row.interets, 0))
}

/** Part du capital déjà remboursée, de 0 à 1. */
export function repaidShare(rows: readonly ScheduleRow[], current: ScheduleRow | undefined): number {
  if (!current || rows.length === 0) return 0
  const principal = rows.reduce((sum, row) => sum + row.capital, 0)
  if (principal <= 0) return 0
  const capitalBefore = current.restant + current.capital
  return Math.min(1, Math.max(0, 1 - capitalBefore / principal))
}

/** Intérêts restant à payer après chaque échéance, pour le graphique. */
export function remainingInterests(rows: readonly ScheduleRow[]): number[] {
  let left = sumInterests(rows)
  return rows.map((row) => (left = round2(left - row.interets)))
}

export type SavingsProjection = {
  /** Épargne projetée par rang d'échéance, jusqu'au remboursement anticipé. */
  savings: Map<number, number>
  early: EarlyRepayment | null
}

/** Épargne projetée mois après mois, et premier mois où elle couvre le capital restant dû. */
export function projectSavings(rows: readonly ScheduleRow[], plan: SavingsPlan, now = new Date()): SavingsProjection | null {
  const current = parseAmount(plan.epargnActuelle)
  const monthly = parseAmount(plan.epargneMensuelle)
  if (rows.length === 0 || !(current >= 0) || !(monthly >= 0)) return null

  const origin = (plan.epargneDateDebut && yearMonthStart(plan.epargneDateDebut)) || startOfMonth(now)
  const savings = new Map<number, number>()
  for (const row of rows) {
    const months = monthsBetween(origin, row.date)
    if (months < 0) continue
    const saved = round2(current + months * monthly)
    savings.set(row.mois, saved)
    if (row.restant > 0 && saved >= row.restant) {
      const interestSaved = sumInterests(rows.slice(row.mois))
      return { savings, early: { mois: row.mois, date: row.date, interestSaved } }
    }
  }
  return { savings, early: null }
}

export type LumpSum = {
  /** Dernière échéance après le versement ; absente si le crédit est soldé. */
  end?: Date
  monthsSaved: number
  interestSaved: number
}

/**
 * Remboursement ponctuel avant l'échéance `current`, à mensualité inchangée : le crédit
 * finit plus tôt. `rate` est le taux mensuel.
 */
export function lumpSum(rows: readonly ScheduleRow[], current: ScheduleRow | undefined, rate: number, payment: number, amount: number): LumpSum | null {
  if (!current || !(amount > 0) || !(payment > 0)) return null
  const left = remainingRows(rows, current)
  let balance = round2(current.restant + current.capital - amount)
  let interests = 0
  let months = 0
  while (balance > 0 && months < left.length) {
    const interest = round2(balance * rate)
    interests = round2(interests + interest)
    balance = round2(balance + interest - payment)
    months += 1
  }
  return {
    end: months > 0 ? left[months - 1].date : undefined,
    monthsSaved: left.length - months,
    interestSaved: round2(sumInterests(left) - interests),
  }
}
