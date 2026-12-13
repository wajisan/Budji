import { createPersistedStore } from '../../../shared/storage/persistedStore'
import { isRecord, readStringArray } from '../../../shared/storage/guards'
import type { CraDays, CraState } from './types'

/** Clé historique de cranr : les jours déjà cochés sont retrouvés tels quels. */
const STORAGE_KEY = 'cranr'
const DAY = /^\d{4}-\d{2}-\d{2}$/
const MONTH = /^\d{4}-\d{2}$/

export function readCraDays(raw: unknown): CraState {
  const state: CraState = readCalendar(raw)
  if (isRecord(raw) && isRecord(raw.others)) {
    state.others = Object.fromEntries(Object.entries(raw.others).map(([id, days]) => [id, readCalendar(days)]))
  }
  return state
}

function readCalendar(raw: unknown): CraDays {
  if (!isRecord(raw)) return { presence: [], absences: [], seeded: [] }
  return {
    presence: readStringArray(raw.presence, DAY),
    absences: readStringArray(raw.absences, DAY),
    seeded: readStringArray(raw.seeded, MONTH),
  }
}

export const craStore = createPersistedStore<CraState>({ key: STORAGE_KEY, read: readCraDays })
