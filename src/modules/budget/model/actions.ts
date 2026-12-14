import { fromDraft, toBill } from './bills'
import type { EntityColor } from './colors'
import { moveLine, putLine, removeLines, reorderLine, setLinesDay, type LineRef } from './lines'
import { removeFolders, reparent } from './tree'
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

/** Enregistre la saisie d'une ligne dans le dossier `to` ; sans `from`, c'est une nouvelle ligne. */
export function saveLine(from: LineRef | undefined, draft: DraftBill, to: string): void {
  notebooksStore.set((all) => putLine(all, from, fromDraft(draft), to))
}

export function removeLine({ folder, index }: LineRef): void {
  update(folder, (n) => ({ ...n, bills: n.bills.filter((_, i) => i !== index) }))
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
  notebooksStore.set((all) => removeFolders(all, [id]))
}

/** Supprime d'un coup des lignes et des dossiers (avec leur contenu). */
export function removeItems(lines: readonly LineRef[], folders: readonly string[]): void {
  notebooksStore.set((all) => removeFolders(removeLines(all, lines), folders))
}

/** Même jour du mois pour plusieurs lignes ; `undefined` le leur retire. */
export function setDay(lines: readonly LineRef[], day: number | undefined): void {
  notebooksStore.set((all) => setLinesDay(all, lines, day))
}

export function moveNotebook(id: string, parentId: string | undefined): void {
  notebooksStore.set((all) => reparent(all, id, parentId))
}
