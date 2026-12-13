import { billsOfSide, sideTotal } from './bills'
import type { Bill, LedgerSide } from './types'

export const CATEGORIES: Record<LedgerSide, readonly string[]> = {
  income: ['Salaire', 'Freelance', 'Petits boulots', 'Autres revenus'],
  expense: ['Courantes', 'Crédit', 'Abonnements', 'Assurances', 'Ludique', 'Autres dépenses'],
}

export const NO_CATEGORY = 'Sans catégorie'

export type CategoryGroup = { category: string; bills: Bill[]; total: number }

/** Blocs d'un côté, dans l'ordre de `CATEGORIES`, puis les catégories inconnues et les lignes sans catégorie. */
export function groupByCategory(bills: readonly Bill[], side: LedgerSide): CategoryGroup[] {
  const lines = billsOfSide(bills, side)
  const used = lines.map((bill) => bill.category ?? NO_CATEGORY)
  const order = [...new Set([...CATEGORIES[side], ...used.filter((c) => c !== NO_CATEGORY), NO_CATEGORY])]
  return order
    .filter((category) => used.includes(category))
    .map((category) => {
      const grouped = lines.filter((bill) => (bill.category ?? NO_CATEGORY) === category)
      return { category, bills: grouped, total: sideTotal(grouped, side) }
    })
}
