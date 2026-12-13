import { round2 } from '../../../shared/lib/format'
import type { Bill, DraftBill, LedgerSide } from './types'

export function sideOf(bill: Bill): LedgerSide {
  if (bill.value > 0) return 'income'
  if (bill.value < 0) return 'expense'
  return bill.kind === 'expense' ? 'expense' : 'income'
}

export function billsOfSide(bills: readonly Bill[], side: LedgerSide): Bill[] {
  return bills.filter((bill) => sideOf(bill) === side)
}

/** Montant mensuel signé d'une ligne. */
export function monthly(bill: Bill): number {
  // Une ligne au TJM ou liée à un crédit n'a de montant qu'une fois passée par `resolveMonth`.
  if (bill.period === 'day' || bill.period === 'loan' || bill.due !== undefined) return 0
  if (bill.period === 'quarter') return bill.value / 3
  return bill.period === 'year' ? bill.value / 12 : bill.value
}

/** Solde mensuel des lignes d'un carnet. */
export function balance(bills: readonly Bill[]): number {
  return round2(bills.reduce((sum, bill) => sum + monthly(bill), 0))
}

/** Somme d'un côté, en valeur absolue. */
export function sideTotal(bills: readonly Bill[], side: LedgerSide): number {
  return round2(billsOfSide(bills, side).reduce((sum, bill) => sum + Math.abs(monthly(bill)), 0))
}

/** Construit une ligne à partir d'une saisie ; le montant saisi est toujours positif, le côté donne le signe. */
export function toBill(side: LedgerSide, label: string, amount: number | string, extra: Pick<Bill, 'category' | 'period' | 'calendar' | 'charges' | 'loan' | 'due' | 'day'> = {}): Bill {
  const n = Math.abs(Number(String(amount).replace(',', '.')))
  const abs = Number.isFinite(n) ? round2(n) : 0
  const bill: Bill = abs === 0 ? { label, value: 0, kind: side } : { label, value: side === 'income' ? abs : -abs }
  if (extra.category) bill.category = extra.category
  // Le TJM est un revenu : côté dépenses la périodicité est ignorée.
  if (extra.period === 'year' || extra.period === 'quarter' || (extra.period === 'day' && side === 'income')) bill.period = extra.period
  if (extra.due && (bill.period === 'year' || bill.period === 'quarter')) bill.due = extra.due
  if (extra.day) bill.day = extra.day
  // La mensualité d'un crédit est une dépense : son montant n'est pas saisi.
  if (extra.period === 'loan' && side === 'expense' && extra.loan) {
    bill.value = 0
    bill.kind = 'expense'
    bill.period = 'loan'
    bill.loan = extra.loan
  }
  if (bill.period === 'day') {
    if (extra.calendar) bill.calendar = extra.calendar
    if (extra.charges) bill.charges = extra.charges
  }
  return bill
}

export function toDraft(bill: Bill): DraftBill {
  const draft: DraftBill = { label: bill.label, amount: bill.value === 0 ? '' : String(Math.abs(bill.value)) }
  if (bill.category) draft.category = bill.category
  if (bill.period) draft.period = bill.period
  if (bill.calendar) draft.calendar = bill.calendar
  if (bill.charges) draft.charges = String(bill.charges)
  if (bill.loan) draft.loan = bill.loan
  if (bill.due) draft.due = bill.due
  if (bill.day) draft.day = String(bill.day)
  return draft
}

/** Pourcentage de cotisations, ramené entre 0 et 100. */
export function parseCharges(input: string | number | undefined): number | undefined {
  const n = Number(String(input ?? '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? Math.min(100, round2(n)) : undefined
}

/** Jour du mois saisi : entier de 1 à 31, sinon aucun. */
export function parseDay(input: string | number | undefined): number | undefined {
  const n = Number(input)
  return Number.isInteger(n) && n >= 1 && n <= 31 ? n : undefined
}

export function isDraftEmpty(draft: DraftBill): boolean {
  if (draft.period === 'loan' && draft.loan) return false
  const n = Number(draft.amount.replace(',', '.'))
  return draft.label.trim() === '' && (!Number.isFinite(n) || n === 0)
}

/** Remplace les lignes d'un côté par le brouillon édité ; les lignes vides sont abandonnées. */
export function replaceSide(bills: readonly Bill[], side: LedgerSide, drafts: readonly DraftBill[]): Bill[] {
  const kept = bills.filter((bill) => sideOf(bill) !== side)
  const edited = drafts.filter((d) => !isDraftEmpty(d)).map((d) => toBill(side, d.label.trim(), d.amount, { ...d, charges: parseCharges(d.charges), day: parseDay(d.day) }))
  return side === 'income' ? [...edited, ...kept] : [...kept, ...edited]
}
