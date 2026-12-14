import { createPersistedStore } from '../../../shared/storage/persistedStore'
import { isGuestSpace } from '../../../shared/storage/space'
import { isRecord, readString } from '../../../shared/storage/guards'
import type { Loan } from './types'

/** Clé historique d'Amorti : les crédits déjà saisis sont retrouvés tels quels. */
const STORAGE_KEY = 'credits'

export function readLoans(raw: unknown): Loan[] {
  if (Array.isArray(raw)) return raw.map(readLoan).filter((loan): loan is Loan => loan !== null)
  return readLegacyLoan()
}

function readLoan(raw: unknown): Loan | null {
  if (!isRecord(raw) || typeof raw.id !== 'string') return null
  const optional = (value: unknown) => (typeof value === 'string' ? value : undefined)
  return {
    id: raw.id,
    name: readString(raw.name, 'Crédit'),
    createdAt: readString(raw.createdAt),
    credit: readString(raw.credit),
    taux: readString(raw.taux),
    mois: readString(raw.mois),
    firstDate: readString(raw.firstDate),
    mensualiteInput: readString(raw.mensualiteInput),
    assurance: optional(raw.assurance),
    jour: optional(raw.jour),
    epargnActuelle: optional(raw.epargnActuelle),
    epargneMensuelle: optional(raw.epargneMensuelle),
    epargneDateDebut: optional(raw.epargneDateDebut),
    entity: optional(raw.entity),
  }
}

/** Toute première version d'Amorti : un seul crédit, une clé par champ. */
function readLegacyLoan(): Loan[] {
  // Ces clés à plat n'existent que dans l'espace invité (celui des apps d'origine).
  if (!isGuestSpace()) return []
  const get = (key: string) => {
    try {
      return localStorage.getItem(key) ?? ''
    } catch {
      return ''
    }
  }
  const legacy = { credit: get('credit'), taux: get('taux'), mois: get('mois'), firstDate: get('firstDate'), mensualiteInput: get('mensualite') }
  if (!Object.values(legacy).some(Boolean)) return []
  return [{ id: 'legacy-credit', name: 'Mon crédit', createdAt: new Date().toISOString(), ...legacy }]
}

export const loansStore = createPersistedStore<Loan[]>({ key: STORAGE_KEY, read: readLoans })

export function useLoan(id: string | undefined): Loan | undefined {
  return loansStore.use().find((loan) => loan.id === id)
}
