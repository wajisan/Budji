import { round2 } from '../../../shared/lib/format'
import { billsOfSide, monthly, sideTotal } from './bills'
import { childrenOf, grandTotal } from './tree'
import type { Bill, LedgerSide, Notebook } from './types'

/** Aperçu d'un mois, à partir de carnets déjà chiffrés par `resolveMonth`. */

/** `amount` : montant mensuel, en valeur absolue. */
export type OverviewLine = { folder: Notebook; bill: Bill; amount: number }
export type OverviewGroup = { folder: Notebook; total: number; lines: OverviewLine[] }

export type Overview = {
  income: number
  expense: number
  remaining: number
  incomeLines: OverviewLine[]
  /** Dépenses par dossier, la plus lourde d'abord. */
  expenseGroups: OverviewGroup[]
  /** Dossiers marqués « Exclu » : ni eux ni leurs sous-dossiers ne sont comptés. */
  excluded: Notebook[]
}

export function overview(all: readonly Notebook[]): Overview {
  const excluded: Notebook[] = []
  const counted = (parentId?: string): Notebook[] =>
    childrenOf(all, parentId).flatMap((folder) => {
      if (folder.countMe) return [folder, ...counted(folder.id)]
      excluded.push(folder)
      return []
    })
  const folders = counted()
  const lines = (folder: Notebook, side: LedgerSide): OverviewLine[] =>
    billsOfSide(folder.bills, side).map((bill) => ({ folder, bill, amount: round2(Math.abs(monthly(bill))) }))
  const total = (side: LedgerSide) => round2(folders.reduce((sum, folder) => sum + sideTotal(folder.bills, side), 0))

  return {
    income: total('income'),
    expense: total('expense'),
    remaining: grandTotal(all),
    incomeLines: folders.flatMap((folder) => lines(folder, 'income')),
    expenseGroups: folders
      .map((folder) => ({ folder, total: sideTotal(folder.bills, 'expense'), lines: lines(folder, 'expense') }))
      .filter((group) => group.lines.length > 0)
      .sort((a, b) => b.total - a.total),
    excluded,
  }
}

/** Parts de la barre « Où part l'argent » : les plus gros dossiers, le reste réuni dans « Autres ». */
export function expenseShares(groups: readonly OverviewGroup[], max = 4): { name: string; total: number; percent: number }[] {
  const spent = groups.filter((group) => group.total > 0).map((group) => ({ name: group.folder.name || 'Sans titre', total: group.total }))
  const shown = spent.length > max ? spent.slice(0, max - 1) : spent
  const rest = spent.slice(shown.length)
  if (rest.length > 0) shown.push({ name: 'Autres', total: round2(rest.reduce((sum, item) => sum + item.total, 0)) })
  const all = spent.reduce((sum, item) => sum + item.total, 0)
  return shown.map((item) => ({ ...item, percent: Math.round((item.total / all) * 100) }))
}
