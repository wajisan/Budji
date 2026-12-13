import { replaceSide } from './bills'
import { createNotebook, notebooksStore } from './storage'
import type { DraftBill, LedgerSide, Notebook } from './types'

const update = (id: string, change: (notebook: Notebook) => Notebook) =>
  notebooksStore.set((all) => all.map((n) => (n.id === id ? change(n) : n)))

export function addNotebook(): Notebook {
  const notebook = createNotebook()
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
  update(id, (n) => ({ ...n, bills: replaceSide(n.bills, side, drafts) }))
}

export function removeNotebook(id: string): void {
  notebooksStore.set((all) => all.filter((n) => n.id !== id))
}
