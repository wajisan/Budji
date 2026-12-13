import { replaceSide, toBill } from './bills'
import { assignCalendars } from './freelance'
import { detach, reparent } from './tree'
import { createNotebook, notebooksStore } from './storage'
import type { Bill, DraftBill, LedgerSide, Notebook } from './types'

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

export function saveSide(id: string, side: LedgerSide, drafts: readonly DraftBill[]): void {
  notebooksStore.set((all) =>
    all.map((n) => (n.id === id ? { ...n, bills: assignCalendars(all, id, replaceSide(n.bills, side, drafts)) } : n)),
  )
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
  addBill(id, toBill('expense', '', 0, { category: 'Crédit', period: 'loan', loan }))
}

export function removeNotebook(id: string): void {
  notebooksStore.set((all) => detach(all, id))
}

export function moveNotebook(id: string, parentId: string | undefined): void {
  notebooksStore.set((all) => reparent(all, id, parentId))
}
