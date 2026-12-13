import { newId } from '../../../shared/lib/ids'
import { createPersistedStore } from '../../../shared/storage/persistedStore'
import { isRecord, readString } from '../../../shared/storage/guards'
import type { Bill, Notebook } from './types'

/** Clé historique de Budji : les carnets déjà saisis sont retrouvés tels quels. */
const STORAGE_KEY = 'tables'

/** Nom donné aux carnets créés par « + » ; un carnet vide qui le porte encore n'est pas enregistré. */
export const DEFAULT_NOTEBOOK_NAME = 'Nouveau budget'

export function createNotebook(name = DEFAULT_NOTEBOOK_NAME): Notebook {
  return { id: newId('notebook'), name, bills: [], countMe: false }
}

export function seedNotebooks(): Notebook[] {
  return [
    { id: 'budji-seed-fixe', name: 'Fixe', countMe: true, bills: [{ label: 'Salaire net', value: 2085 }, { label: 'Abonnement musique', value: -9.99 }] },
    { id: 'budji-seed-variable', name: 'Variable', countMe: false, bills: [{ label: 'Salaire futur', value: 2755 }] },
  ]
}

/** Un carnet tout juste créé et laissé vide n'encombre pas le stockage. */
export function isWorthSaving(notebook: Notebook): boolean {
  return notebook.bills.length > 0 || notebook.name.trim() !== DEFAULT_NOTEBOOK_NAME
}

export function readNotebooks(raw: unknown): Notebook[] {
  if (!Array.isArray(raw)) return seedNotebooks()
  const notebooks = raw.map(readNotebook).filter((n): n is Notebook => n !== null && isWorthSaving(n))
  return notebooks.length > 0 ? notebooks : seedNotebooks()
}

function readNotebook(raw: unknown): Notebook | null {
  if (!isRecord(raw)) return null
  return {
    id: readString(raw.id) || newId('notebook'),
    name: readString(raw.name, 'Budget'),
    bills: Array.isArray(raw.bills) ? raw.bills.map(readBill) : [],
    countMe: raw.countMe === true,
  }
}

function readBill(raw: unknown): Bill {
  if (!isRecord(raw)) return { label: '', value: 0 }
  const n = Number(raw.value)
  const value = Number.isFinite(n) ? n : 0
  const bill: Bill = { label: readString(raw.label), value }
  if (value === 0 && (raw.kind === 'income' || raw.kind === 'expense')) bill.kind = raw.kind
  return bill
}

export const notebooksStore = createPersistedStore<Notebook[]>({
  key: STORAGE_KEY,
  read: readNotebooks,
  write: (notebooks) => notebooks.filter(isWorthSaving),
})
