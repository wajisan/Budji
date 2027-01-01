import { parseDay } from '../../../shared/lib/day'
import { round2 } from '../../../shared/lib/format'
import { parsePercent } from './shares'
import type { Bill, DraftBill, LedgerSide, LineType } from './types'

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
  // Une ligne au TJM, liée à un crédit ou en pourcentage n'a de montant qu'une fois passée par `resolveMonth`.
  return bill.period === 'day' || bill.period === 'loan' || bill.share ? 0 : bill.value
}

/** Solde mensuel des lignes d'un carnet. */
export function balance(bills: readonly Bill[]): number {
  return round2(bills.reduce((sum, bill) => sum + monthly(bill), 0))
}

/** Somme d'un côté, en valeur absolue. */
export function sideTotal(bills: readonly Bill[], side: LedgerSide): number {
  return round2(billsOfSide(bills, side).reduce((sum, bill) => sum + Math.abs(monthly(bill)), 0))
}

type Extra = Pick<Bill, 'category' | 'period' | 'calendar' | 'charges' | 'loan' | 'day' | 'id' | 'share'>

/** Construit une ligne à partir d'une saisie ; le montant saisi est toujours positif, le côté donne le signe. */
export function toBill(side: LedgerSide, label: string, amount: number | string, extra: Extra = {}): Bill {
  const n = Math.abs(Number(String(amount).replace(',', '.')))
  const abs = Number.isFinite(n) ? round2(n) : 0
  const bill: Bill = abs === 0 ? { label, value: 0, kind: side } : { label, value: side === 'income' ? abs : -abs }
  if (extra.id) bill.id = extra.id
  if (extra.category) bill.category = extra.category
  // Le TJM est un revenu.
  if (extra.period === 'day' && side === 'income') bill.period = 'day'
  if (extra.day) bill.day = extra.day
  // La mensualité d'un crédit est une dépense : son montant n'est pas saisi.
  if (extra.period === 'loan' && side === 'expense' && extra.loan) {
    bill.value = 0
    bill.kind = 'expense'
    bill.period = 'loan'
    bill.loan = extra.loan
  }
  // Le montant d'un pourcentage vient de la ligne d'origine : il n'est pas saisi non plus.
  if (extra.share && !extra.period) {
    bill.value = 0
    bill.kind = side
    bill.share = extra.share
  }
  if (bill.period === 'day') {
    if (extra.calendar) bill.calendar = extra.calendar
    if (extra.charges) bill.charges = extra.charges
  }
  return bill
}

export function typeOf(bill: Bill): LineType {
  return bill.period ?? sideOf(bill)
}

export function toDraft(bill: Bill): DraftBill {
  const draft: DraftBill = { type: typeOf(bill), label: bill.label, amount: bill.value === 0 ? '' : String(Math.abs(bill.value)) }
  if (bill.id) draft.id = bill.id
  if (bill.share) draft.share = { percent: String(bill.share.percent), source: bill.share.of }
  if (bill.category) draft.category = bill.category
  if (bill.calendar) draft.calendar = bill.calendar
  if (bill.charges) draft.charges = String(bill.charges)
  if (bill.loan) draft.loan = bill.loan
  if (bill.day) draft.day = String(bill.day)
  return draft
}

export function fromDraft(draft: DraftBill): Bill {
  const side: LedgerSide = draft.type === 'income' || draft.type === 'day' ? 'income' : 'expense'
  const period = draft.type === 'day' || draft.type === 'loan' ? draft.type : undefined
  const percent = parsePercent(draft.share?.percent)
  return toBill(side, draft.label.trim(), draft.amount, {
    id: draft.id,
    share: draft.share?.source && percent ? { of: draft.share.source, percent } : undefined,
    category: draft.category,
    period,
    calendar: draft.calendar,
    charges: parseCharges(draft.charges),
    loan: draft.loan,
    day: parseDay(draft.day),
  })
}

/** Pourcentage de cotisations, ramené entre 0 et 100. */
export function parseCharges(input: string | number | undefined): number | undefined {
  const n = Number(String(input ?? '').replace(',', '.'))
  return Number.isFinite(n) && n > 0 ? Math.min(100, round2(n)) : undefined
}

export function isDraftEmpty(draft: DraftBill): boolean {
  if (draft.type === 'loan' && draft.loan) return false
  if (draft.share) return !draft.share.source || !parsePercent(draft.share.percent)
  const n = Number(draft.amount.replace(',', '.'))
  return draft.label.trim() === '' && (!Number.isFinite(n) || n === 0)
}
