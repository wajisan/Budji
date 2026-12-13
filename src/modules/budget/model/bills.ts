import { round2 } from '../../../shared/lib/format'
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
  // Une ligne au TJM ou liée à un crédit n'a de montant qu'une fois passée par `resolveMonth`.
  return bill.period === 'day' || bill.period === 'loan' ? 0 : bill.value
}

/** Solde mensuel des lignes d'un carnet. */
export function balance(bills: readonly Bill[]): number {
  return round2(bills.reduce((sum, bill) => sum + monthly(bill), 0))
}

/** Somme d'un côté, en valeur absolue. */
export function sideTotal(bills: readonly Bill[], side: LedgerSide): number {
  return round2(billsOfSide(bills, side).reduce((sum, bill) => sum + Math.abs(monthly(bill)), 0))
}

type Extra = Pick<Bill, 'category' | 'period' | 'calendar' | 'charges' | 'loan' | 'day'>

/** Construit une ligne à partir d'une saisie ; le montant saisi est toujours positif, le côté donne le signe. */
export function toBill(side: LedgerSide, label: string, amount: number | string, extra: Extra = {}): Bill {
  const n = Math.abs(Number(String(amount).replace(',', '.')))
  const abs = Number.isFinite(n) ? round2(n) : 0
  const bill: Bill = abs === 0 ? { label, value: 0, kind: side } : { label, value: side === 'income' ? abs : -abs }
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
  if (bill.period === 'day') {
    if (extra.calendar) bill.calendar = extra.calendar
    if (extra.charges) bill.charges = extra.charges
  }
  return bill
}

export function typeOf(bill: Bill): LineType {
  return bill.period ?? 'amount'
}

export function toDraft(bill: Bill): DraftBill {
  const type = typeOf(bill)
  // Une dépense encore à 0 garde son signe : « -0 ».
  const amount = bill.value === 0 ? (type === 'amount' && bill.kind === 'expense' ? '-0' : '') : String(bill.value)
  const draft: DraftBill = { type, label: bill.label, amount }
  if (bill.category) draft.category = bill.category
  if (bill.calendar) draft.calendar = bill.calendar
  if (bill.charges) draft.charges = String(bill.charges)
  if (bill.loan) draft.loan = bill.loan
  if (bill.day) draft.day = String(bill.day)
  return draft
}

export function fromDraft(draft: DraftBill): Bill {
  // Revenu et dépense ne diffèrent que par le signe saisi (le « − » typographique est accepté).
  const negative = /^\s*[-−]/.test(draft.amount)
  const side: LedgerSide = draft.type === 'loan' || (draft.type === 'amount' && negative) ? 'expense' : 'income'
  return toBill(side, draft.label.trim(), draft.amount.replace(/[-−\s]/g, ''), {
    category: draft.category,
    period: draft.type === 'amount' ? undefined : draft.type,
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

/** Jour du mois saisi : entier de 1 à 31, sinon aucun. */
export function parseDay(input: string | number | undefined): number | undefined {
  const n = Number(input)
  return Number.isInteger(n) && n >= 1 && n <= 31 ? n : undefined
}

export function isDraftEmpty(draft: DraftBill): boolean {
  if (draft.type === 'loan' && draft.loan) return false
  const n = Number(draft.amount.replace(',', '.').replace(/[-−\s]/g, ''))
  return draft.label.trim() === '' && (!Number.isFinite(n) || n === 0)
}
