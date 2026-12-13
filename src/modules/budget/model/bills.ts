import { round2 } from '../../../shared/lib/format'
import type { Bill, DraftBill, LedgerSide, Notebook } from './types'

export function sideOf(bill: Bill): LedgerSide {
  if (bill.value > 0) return 'income'
  if (bill.value < 0) return 'expense'
  return bill.kind === 'expense' ? 'expense' : 'income'
}

export function billsOfSide(bills: readonly Bill[], side: LedgerSide): Bill[] {
  return bills.filter((bill) => sideOf(bill) === side)
}

/** Solde d'un carnet. */
export function balance(bills: readonly Bill[]): number {
  return round2(bills.reduce((sum, bill) => sum + bill.value, 0))
}

/** Somme d'un côté, en valeur absolue. */
export function sideTotal(bills: readonly Bill[], side: LedgerSide): number {
  return round2(billsOfSide(bills, side).reduce((sum, bill) => sum + Math.abs(bill.value), 0))
}

/** Total des carnets comptés. */
export function grandTotal(notebooks: readonly Notebook[]): number {
  return round2(notebooks.filter((n) => n.countMe).reduce((sum, n) => sum + balance(n.bills), 0))
}

/** Construit une ligne à partir d'une saisie ; le montant saisi est toujours positif, le côté donne le signe. */
export function toBill(side: LedgerSide, label: string, amount: number | string): Bill {
  const n = Math.abs(Number(String(amount).replace(',', '.')))
  const abs = Number.isFinite(n) ? round2(n) : 0
  if (abs === 0) return { label, value: 0, kind: side }
  return { label, value: side === 'income' ? abs : -abs }
}

export function toDraft(bill: Bill): DraftBill {
  return { label: bill.label, amount: bill.value === 0 ? '' : String(Math.abs(bill.value)) }
}

export function isDraftEmpty(draft: DraftBill): boolean {
  const n = Number(draft.amount.replace(',', '.'))
  return draft.label.trim() === '' && (!Number.isFinite(n) || n === 0)
}

/** Remplace les lignes d'un côté par le brouillon édité ; les lignes vides sont abandonnées. */
export function replaceSide(bills: readonly Bill[], side: LedgerSide, drafts: readonly DraftBill[]): Bill[] {
  const kept = bills.filter((bill) => sideOf(bill) !== side)
  const edited = drafts.filter((d) => !isDraftEmpty(d)).map((d) => toBill(side, d.label.trim(), d.amount))
  return side === 'income' ? [...edited, ...kept] : [...kept, ...edited]
}
