import { fromDraft, toBill } from './bills'
import type { EntityColor } from './colors'
import { moveLine, putLine, type LineRef } from './lines'
import { detach, reparent } from './tree'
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

export function addBill(id: string, bill: Bill): void {
  update(id, (n) => ({ ...n, bills: [...n.bills, bill] }))
}

/** Change le TJM et les cotisations de la ligne au TJM à cette position. */
export function setDailyRate(id: string, index: number, rate: string, charges: number | undefined): void {
  update(id, (n) => ({
    ...n,
    bills: n.bills.map((bill, i) => (i === index && bill.period === 'day' ? toBill('income', bill.label, rate, { ...bill, charges }) : bill)),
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

export function removeNotebook(id: string): void {
  notebooksStore.set((all) => detach(all, id))
}

export function moveNotebook(id: string, parentId: string | undefined): void {
  notebooksStore.set((all) => reparent(all, id, parentId))
}
