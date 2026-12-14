import { assignCalendars } from './freelance'
import type { Bill, Notebook } from './types'

/** Une ligne se désigne par son dossier et sa position : elle n'a pas d'identifiant. */
export type LineRef = { folder: string; index: number }

/**
 * Range `bill` dans le dossier `to` : à la place de `from` si c'est le même dossier, sinon en tête,
 * en le retirant de sa place d'origine. Sans `from`, c'est une nouvelle ligne : elle aussi va en tête.
 */
export function putLine(all: Notebook[], from: LineRef | undefined, bill: Bill, to: string): Notebook[] {
  if (!all.some((n) => n.id === to)) return all
  return all.map((n) => {
    const source = n.id === from?.folder
    if (!source && n.id !== to) return n
    let bills = n.bills
    if (source && n.id === to) bills = bills.map((b, i) => (i === from.index ? bill : b))
    else if (source) bills = bills.filter((_, i) => i !== from.index)
    else bills = [bill, ...bills]
    return { ...n, bills: assignCalendars(all, n.id, bills) }
  })
}

/** Déplace une ligne telle quelle dans un autre dossier. */
export function moveLine(all: Notebook[], from: LineRef, to: string): Notebook[] {
  const bill = all.find((n) => n.id === from.folder)?.bills[from.index]
  return bill && from.folder !== to ? putLine(all, from, bill, to) : all
}

/** Change l'ordre des lignes d'un dossier : la ligne `from` prend la position `to`. */
export function reorderLine(all: Notebook[], from: LineRef, to: number): Notebook[] {
  const folder = all.find((n) => n.id === from.folder)
  if (!folder || from.index === to || !folder.bills[from.index] || to < 0 || to >= folder.bills.length) return all
  const bills = [...folder.bills]
  const [bill] = bills.splice(from.index, 1)
  bills.splice(to, 0, bill)
  return all.map((n) => (n === folder ? { ...n, bills } : n))
}

/** Retire plusieurs lignes d'un coup : les positions restent celles d'avant la suppression. */
export function removeLines(all: Notebook[], refs: readonly LineRef[]): Notebook[] {
  if (refs.length === 0) return all
  return all.map((n) => {
    const gone = new Set(refs.filter((ref) => ref.folder === n.id).map((ref) => ref.index))
    return gone.size === 0 ? n : { ...n, bills: n.bills.filter((_, i) => !gone.has(i)) }
  })
}

/** Donne le même jour du mois à plusieurs lignes ; `undefined` le leur retire. */
export function setLinesDay(all: Notebook[], refs: readonly LineRef[], day: number | undefined): Notebook[] {
  if (refs.length === 0) return all
  return all.map((n) => {
    const picked = new Set(refs.filter((ref) => ref.folder === n.id).map((ref) => ref.index))
    if (picked.size === 0) return n
    return {
      ...n,
      bills: n.bills.map((bill, i) => {
        if (!picked.has(i)) return bill
        const { day: _previous, ...rest } = bill
        return day === undefined ? rest : { ...rest, day }
      }),
    }
  })
}
