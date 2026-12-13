import { assignCalendars } from './freelance'
import type { Bill, Notebook } from './types'

/** Une ligne se désigne par son dossier et sa position : elle n'a pas d'identifiant. */
export type LineRef = { folder: string; index: number }

/**
 * Range `bill` dans le dossier `to` : à la place de `from` si c'est le même dossier, sinon à la fin,
 * en le retirant de sa place d'origine. Sans `from`, c'est une nouvelle ligne.
 */
export function putLine(all: Notebook[], from: LineRef | undefined, bill: Bill, to: string): Notebook[] {
  if (!all.some((n) => n.id === to)) return all
  return all.map((n) => {
    const source = n.id === from?.folder
    if (!source && n.id !== to) return n
    let bills = n.bills
    if (source && n.id === to) bills = bills.map((b, i) => (i === from.index ? bill : b))
    else if (source) bills = bills.filter((_, i) => i !== from.index)
    else bills = [...bills, bill]
    return { ...n, bills: assignCalendars(all, n.id, bills) }
  })
}

/** Déplace une ligne telle quelle dans un autre dossier. */
export function moveLine(all: Notebook[], from: LineRef, to: string): Notebook[] {
  const bill = all.find((n) => n.id === from.folder)?.bills[from.index]
  return bill && from.folder !== to ? putLine(all, from, bill, to) : all
}
