import { round2 } from '../../../shared/lib/format'
import { balance, monthly, sideTotal } from './bills'
import { childrenOf, folderSideTotal, folderTotal } from './tree'
import type { Bill, Notebook } from './types'

/**
 * Aperçu d'un mois pour un dossier, à partir de carnets déjà chiffrés par `resolveMonth`.
 * Le dossier ouvert compte toujours, même marqué « Exclu » (ce drapeau ne joue que sur le total de son parent).
 */

/** `amount` : montant mensuel signé. */
export type OverviewLine = { folder: Notebook; bill: Bill; amount: number }

/** Ligne d'un tableau : une ligne du dossier, ou un sous-dossier résumé à son total. */
export type OverviewRow = { line: OverviewLine; folder?: undefined } | { folder: Notebook; total: number; line?: undefined }

export type OverviewTable = {
  folder: Notebook
  /** Solde du tableau (sous-dossiers comptés compris). */
  total: number
  /** Dépenses du tableau, pour la répartition. */
  expense: number
  rows: OverviewRow[]
}

export type Overview = {
  income: number
  expense: number
  benefit: number
  /** Toutes les lignes comptées du dossier et de sa descendance. */
  lines: OverviewLine[]
  /** Les lignes du dossier, puis un tableau par sous-dossier, où ses propres sous-dossiers sont des lignes. */
  tables: OverviewTable[]
  /** Sous-dossiers marqués « Exclu » : ni eux ni leur descendance ne sont comptés. */
  excluded: Notebook[]
}

const lineOf = (folder: Notebook, bill: Bill): OverviewLine => ({ folder, bill, amount: round2(monthly(bill)) })

export function overview(all: readonly Notebook[], folderId?: string): Overview {
  const folder = all.find((n) => n.id === folderId) ?? all.find((n) => n.parentId === undefined) ?? all[0]
  if (!folder) return { income: 0, expense: 0, benefit: 0, lines: [], tables: [], excluded: [] }

  const excluded: Notebook[] = []
  const counted = (parentId: string): Notebook[] =>
    childrenOf(all, parentId).flatMap((child) => {
      if (child.countMe) return [child, ...counted(child.id)]
      excluded.push(child)
      return []
    })
  const folders = [folder, ...counted(folder.id)]

  const own: OverviewTable = {
    folder,
    total: balance(folder.bills),
    expense: sideTotal(folder.bills, 'expense'),
    rows: folder.bills.map((bill) => ({ line: lineOf(folder, bill) })),
  }
  const tables = childrenOf(all, folder.id).map(
    (child): OverviewTable => ({
      folder: child,
      total: folderTotal(all, child),
      expense: folderSideTotal(all, child, 'expense'),
      rows: [
        ...child.bills.map((bill) => ({ line: lineOf(child, bill) })),
        ...childrenOf(all, child.id).map((sub) => ({ folder: sub, total: folderTotal(all, sub) })),
      ],
    }),
  )

  return {
    income: folderSideTotal(all, folder, 'income'),
    expense: folderSideTotal(all, folder, 'expense'),
    benefit: folderTotal(all, folder),
    lines: folders.flatMap((f) => f.bills.map((bill) => lineOf(f, bill))),
    tables: [own, ...tables],
    excluded,
  }
}

/** Parts de la barre « Où part l'argent » : les plus gros tableaux comptés, le reste réuni dans « Autres ». */
export function expenseShares(tables: readonly OverviewTable[], max = 4): { name: string; total: number; percent: number }[] {
  const spent = tables
    .filter((table, index) => index === 0 || table.folder.countMe)
    .filter((table) => table.expense > 0)
    .map((table) => ({ name: table.folder.name || 'Sans titre', total: table.expense }))
    .sort((a, b) => b.total - a.total)
  const shown = spent.length > max ? spent.slice(0, max - 1) : spent
  const rest = spent.slice(shown.length)
  if (rest.length > 0) shown.push({ name: 'Autres', total: round2(rest.reduce((sum, item) => sum + item.total, 0)) })
  const all = spent.reduce((sum, item) => sum + item.total, 0)
  return shown.map((item) => ({ ...item, percent: Math.round((item.total / all) * 100) }))
}
