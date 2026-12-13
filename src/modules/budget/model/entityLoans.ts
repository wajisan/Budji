import { childrenOf, rootOf } from './tree'
import type { Notebook } from './types'

/**
 * Entité d'un crédit : celle enregistrée à sa création ; pour un crédit plus ancien, celle du dossier
 * qui porte sa mensualité, sinon la première entité.
 */
export function loanEntity(loan: { id: string; entity?: string }, all: readonly Notebook[]): string | undefined {
  const roots = childrenOf(all, undefined)
  if (loan.entity && roots.some((root) => root.id === loan.entity)) return loan.entity
  const holder = all.find((n) => n.bills.some((bill) => bill.period === 'loan' && bill.loan === loan.id))
  return holder ? rootOf(all, holder.id) : roots[0]?.id
}

export function entityLoans<T extends { id: string; entity?: string }>(loans: readonly T[], all: readonly Notebook[], entity: string): T[] {
  return loans.filter((loan) => loanEntity(loan, all) === entity)
}
