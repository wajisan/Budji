import { fromDraft, toBill } from './bills'
import type { EntityColor } from './colors'
import { moveLine, putLine, removeLines, reorderLine, setLinesDay, type LineRef } from './lines'
import { identify } from './shares'
import { placeFolder, removeFolders, reparent } from './tree'
import { dropOrphanTransfers, linkTransfer, newTransferId, peerFits, withPeers } from './transfers'
import { createNotebook, notebooksStore } from './storage'
import type { Bill, DraftBill, Notebook } from './types'

const update = (id: string, change: (notebook: Notebook) => Notebook) =>
  notebooksStore.set((all) => all.map((n) => (n.id === id ? change(n) : n)))

export function addNotebook(parentId?: string): Notebook {
  const notebook = createNotebook()
  if (parentId) notebook.parentId = parentId
  notebooksStore.set((all) => [...all, notebook])
  return notebook
}

export function toggleCounted(id: string): void {
  update(id, (n) => ({ ...n, countMe: !n.countMe }))
}

export function renameNotebook(id: string, name: string): void {
  update(id, (n) => ({ ...n, name: name.trim() || n.name }))
}

export function setColor(id: string, color: EntityColor | undefined): void {
  update(id, ({ color: _previous, ...n }) => (color ? { ...n, color } : n))
}

/**
 * Enregistre la saisie d'une ligne dans le dossier `to` ; sans `from`, c'est une nouvelle ligne.
 * Avec `draft.share`, la ligne d'origine reçoit au besoin l'identifiant qui la désigne.
 * Avec `draft.peer`, c'est un virement : l'autre moitié est accordée dans ce dossier d'une autre entité.
 */
export function saveLine(from: LineRef | undefined, draft: DraftBill, to: string): void {
  notebooksStore.set((stored) => {
    const { all, id: of } = draft.share ? identify(stored, to, draft.share.source) : { all: stored, id: '' }
    const previous = from ? all.find((n) => n.id === from.folder)?.bills[from.index] : undefined
    const peer = (draft.type === 'income' || draft.type === 'expense') && draft.peer && peerFits(all, to, draft.peer) ? draft.peer : undefined
    const id = previous?.transfer ?? (peer ? newTransferId() : undefined)
    const bill = fromDraft(draft.share ? { ...draft, share: { ...draft.share, source: of } } : draft)
    const saved = peer ? { ...bill, transfer: id } : bill
    const next = putLine(all, from, saved, to)
    return id ? linkTransfer(next, to, { ...saved, transfer: id }, peer) : next
  })
}

/** Retire des lignes, et l'autre moitié des virements touchés. */
const withoutOrphans = (change: (all: Notebook[]) => Notebook[]) => notebooksStore.set((all) => dropOrphanTransfers(all, change(all)))

export function removeLine(ref: LineRef): void {
  withoutOrphans((all) => removeLines(all, [ref]))
}

export function dropLine(from: LineRef, to: string): void {
  notebooksStore.set((all) => moveLine(all, from, to))
}

/** La ligne `from` prend la position `to` dans son dossier. */
export function orderLine(from: LineRef, to: number): void {
  notebooksStore.set((all) => reorderLine(all, from, to))
}

/** Une ligne ajoutée va en tête de son dossier. */
export function addBill(id: string, bill: Bill): void {
  update(id, (n) => ({ ...n, bills: [bill, ...n.bills] }))
}

/** Change le TJM de la ligne au TJM à cette position. */
export function setDailyRate(id: string, index: number, rate: string): void {
  update(id, (n) => ({
    ...n,
    bills: n.bills.map((bill, i) => (i === index && bill.period === 'day' ? toBill('income', bill.label, rate, bill) : bill)),
  }))
}

/** Dépense liée à un crédit : sa mensualité suivra le mois affiché. */
export function addLoanLine(id: string, loan: string): void {
  addBill(id, toBill('expense', '', 0, { period: 'loan', loan }))
}

/** Un crédit supprimé disparaît aussi des dossiers. */
export function removeLoanLines(loan: string): void {
  notebooksStore.set((all) =>
    all.some((n) => n.bills.some((bill) => bill.loan === loan))
      ? all.map((n) => ({ ...n, bills: n.bills.filter((bill) => bill.loan !== loan) }))
      : all,
  )
}

/** Supprime un dossier avec ses lignes et ses sous-dossiers. */
export function removeNotebook(id: string): void {
  withoutOrphans((all) => removeFolders(all, [id]))
}

/** Supprime d'un coup des lignes et des dossiers (avec leur contenu). */
export function removeItems(lines: readonly LineRef[], folders: readonly string[]): void {
  withoutOrphans((all) => removeFolders(removeLines(all, lines), folders))
}

/** Même jour du mois pour plusieurs lignes (et l'autre moitié des virements) ; `undefined` le leur retire. */
export function setDay(lines: readonly LineRef[], day: number | undefined): void {
  notebooksStore.set((all) => setLinesDay(all, withPeers(all, lines), day))
}

export function moveNotebook(id: string, parentId: string | undefined): void {
  notebooksStore.set((all) => reparent(all, id, parentId))
}

/** Range un dossier juste avant ou après un autre (ordre, et au besoin changement de parent). */
export function placeNotebook(id: string, target: string, side: 'before' | 'after'): void {
  notebooksStore.set((all) => placeFolder(all, id, target, side))
}
