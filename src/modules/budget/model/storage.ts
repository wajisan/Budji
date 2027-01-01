import { round2 } from '../../../shared/lib/format'
import { newId } from '../../../shared/lib/ids'
import { createPersistedStore } from '../../../shared/storage/persistedStore'
import { isGuestSpace } from '../../../shared/storage/space'
import { isRecord, readString } from '../../../shared/storage/guards'
import { parseDay } from '../../../shared/lib/day'
import { parseCharges } from './bills'
import { parsePercent } from './shares'
import { isEntityColor } from './colors'
import type { Bill, Notebook } from './types'

/** Clé historique de Budji : les carnets déjà saisis sont retrouvés tels quels. */
const STORAGE_KEY = 'tables'

/** Nom donné aux carnets créés par « + » ; un carnet vide qui le porte encore n'est pas enregistré. */
export const DEFAULT_NOTEBOOK_NAME = 'Nouveau budget'

export function createNotebook(name = DEFAULT_NOTEBOOK_NAME): Notebook {
  return { id: newId('notebook'), name, bills: [], countMe: true }
}

export function seedNotebooks(): Notebook[] {
  return [
    { id: 'budji-seed-fixe', name: 'Fixe', countMe: true, bills: [{ label: 'Salaire net', value: 2085 }, { label: 'Abonnement musique', value: -9.99 }] },
    { id: 'budji-seed-variable', name: 'Variable', countMe: false, bills: [{ label: 'Salaire futur', value: 2755 }] },
  ]
}

/** Un carnet tout juste créé et laissé vide n'encombre pas le stockage, sauf s'il porte des sous-dossiers. */
export function savable(notebooks: readonly Notebook[]): Notebook[] {
  const keep = (n: Notebook): boolean =>
    n.bills.length > 0 || n.name.trim() !== DEFAULT_NOTEBOOK_NAME || notebooks.some((child) => child.parentId === n.id && keep(child))
  return notebooks.filter(keep)
}

/** L'exemple de départ n'est montré qu'en invité : un compte commence vide (et ne l'enverrait pas au serveur). */
const starter = (): Notebook[] => (isGuestSpace() ? seedNotebooks() : [])

export function readNotebooks(raw: unknown): Notebook[] {
  if (!Array.isArray(raw)) return starter()
  const notebooks = savable(detachBrokenParents(raw.map(readNotebook).filter((n): n is Notebook => n !== null)))
  return notebooks.length > 0 ? notebooks : starter()
}

function readNotebook(raw: unknown): Notebook | null {
  if (!isRecord(raw)) return null
  const notebook: Notebook = {
    id: readString(raw.id) || newId('notebook'),
    name: readString(raw.name, 'Budget'),
    bills: Array.isArray(raw.bills) ? raw.bills.map(readBill) : [],
    countMe: raw.countMe === true,
  }
  if (typeof raw.parentId === 'string') notebook.parentId = raw.parentId
  if (isEntityColor(raw.color)) notebook.color = raw.color
  return notebook
}

/** Un parent introuvable ou une boucle ramène le dossier à la racine : rien ne doit disparaître de l'écran. */
function detachBrokenParents(notebooks: Notebook[]): Notebook[] {
  const byId = new Map(notebooks.map((n) => [n.id, n]))
  for (const notebook of notebooks) {
    const seen = new Set([notebook.id])
    for (let parentId = notebook.parentId; parentId !== undefined; parentId = byId.get(parentId)?.parentId) {
      if (!byId.has(parentId) || seen.has(parentId)) {
        delete notebook.parentId
        break
      }
      seen.add(parentId)
    }
  }
  return notebooks
}

export function readBill(raw: unknown): Bill {
  if (!isRecord(raw)) return { label: '', value: 0 }
  const n = Number(raw.value)
  // Tout est mensuel : une ancienne ligne trimestrielle ou annuelle est relue au tiers ou au douzième.
  const per = raw.period === 'quarter' ? 3 : raw.period === 'year' ? 12 : 1
  const value = Number.isFinite(n) ? round2(n / per) : 0
  const bill: Bill = { label: readString(raw.label), value }
  if (value === 0 && (raw.kind === 'income' || raw.kind === 'expense')) bill.kind = raw.kind
  if (value === 0 && per > 1 && bill.kind === undefined) bill.kind = n < 0 ? 'expense' : 'income'
  if (typeof raw.id === 'string' && raw.id) bill.id = raw.id
  const percent = isRecord(raw.share) && typeof raw.share.percent === 'number' ? parsePercent(raw.share.percent) : undefined
  if (isRecord(raw.share) && typeof raw.share.of === 'string' && raw.share.of && percent && raw.period !== 'day' && raw.period !== 'loan') {
    bill.share = { of: raw.share.of, percent }
    bill.value = 0
    bill.kind = raw.kind === 'income' ? 'income' : 'expense'
  }
  if (typeof raw.category === 'string' && raw.category) bill.category = raw.category
  if (raw.period === 'day') bill.period = 'day'
  if (typeof raw.transfer === 'string' && raw.transfer && raw.period !== 'day' && raw.period !== 'loan') bill.transfer = raw.transfer
  const day = parseDay(typeof raw.day === 'number' ? raw.day : undefined)
  if (day) bill.day = day
  if (raw.period === 'loan' && typeof raw.loan === 'string' && raw.loan) {
    bill.period = 'loan'
    bill.loan = raw.loan
    bill.kind = 'expense'
  }
  if (bill.period === 'day') {
    if (typeof raw.calendar === 'string' && raw.calendar) bill.calendar = raw.calendar
    const charges = parseCharges(typeof raw.charges === 'number' ? raw.charges : undefined)
    if (charges) bill.charges = charges
  }
  return bill
}

export const notebooksStore = createPersistedStore<Notebook[]>({
  key: STORAGE_KEY,
  read: readNotebooks,
  write: savable,
})
