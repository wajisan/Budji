import { useSyncExternalStore } from 'react'
import { api, ApiError } from '../auth/api'
import { authState, markExpired, markOffline, refreshAuth, subscribeAuth } from '../auth/session'
import type { PersistedStore } from '../storage/persistedStore'
import { spaceKey, userSpace } from '../storage/space'
import { merge3, type ItemSpec } from './merge'

/**
 * Synchro des stores d'un compte avec le serveur. Le navigateur reste la source de travail (hors connexion compris) ;
 * le serveur garde pour chaque store un document et sa révision.
 * - Pour chaque store on mémorise la dernière version synchronisée (`base`) et sa révision.
 * - Modification locale : envoi après une seconde de calme, conditionné à la révision connue.
 * - Le serveur a avancé (autre appareil) : fusion à trois voies par élément (`merge3`), puis renvoi.
 */

export type SyncEntry = {
  /** Nom du document côté serveur (la clé localStorage d'origine). */
  name: string
  store: PersistedStore<any>
  spec: ItemSpec
}

export type SyncStatus = {
  state: 'idle' | 'syncing' | 'offline' | 'expired' | 'error'
  /** Des modifications locales ne sont pas encore sur le serveur. */
  dirty: boolean
  lastSync?: number
}

type Meta = { rev: number; base: unknown }
type RemoteDoc = { rev: number; data: unknown }

const PUSH_DELAY = 1000
const PULL_EVERY = 5 * 60_000

let status: SyncStatus = { state: 'idle', dirty: false }
const listeners = new Set<() => void>()
const setStatus = (patch: Partial<SyncStatus>) => {
  status = { ...status, ...patch }
  listeners.forEach((l) => l())
}
export const syncStatus = () => status
export const useSyncStatus = () =>
  useSyncExternalStore((l) => {
    listeners.add(l)
    return () => listeners.delete(l)
  }, syncStatus)

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)
const metaKey = (name: string) => spaceKey(`sync:${name}`)

function loadMeta(name: string): Meta | null {
  try {
    const raw = JSON.parse(localStorage.getItem(metaKey(name)) ?? 'null') as Meta | null
    return raw && typeof raw.rev === 'number' ? raw : null
  } catch {
    return null
  }
}

function saveMeta(name: string, meta: Meta) {
  try {
    localStorage.setItem(metaKey(name), JSON.stringify(meta))
  } catch {
    // stockage plein : on resynchronisera tout au prochain chargement
  }
}

let entries: SyncEntry[] = []
/** Vrai pendant qu'on écrit dans un store ce qui vient du serveur : ce n'est pas une modification locale. */
let applying = false
let running: Promise<void> | null = null
let again: 'pull' | 'push' | null = null
let timer: ReturnType<typeof setTimeout> | undefined

function apply(entry: SyncEntry, raw: unknown) {
  applying = true
  try {
    entry.store.replace(raw)
  } finally {
    applying = false
  }
}

const isDirty = (entry: SyncEntry) => {
  const meta = loadMeta(entry.name)
  return !meta || !same(entry.store.raw(), meta.base)
}
const refreshDirty = () => setStatus({ dirty: entries.some(isDirty) })

/** Envoie la version locale ; sur conflit, fusionne avec celle du serveur et recommence. */
async function push(entry: SyncEntry, meta: Meta | null): Promise<void> {
  let current = meta ?? { rev: 0, base: null }
  for (let attempt = 0; attempt < 4; attempt++) {
    const local = entry.store.raw()
    if (meta && same(local, current.base)) return
    try {
      const { rev } = await api<{ rev: number }>('PUT', `/api/sync/${entry.name}`, { baseRev: current.rev, data: local })
      saveMeta(entry.name, { rev, base: local })
      return
    } catch (error) {
      if (!(error instanceof ApiError) || error.status !== 409) throw error
      const remote = error.body as unknown as RemoteDoc
      apply(entry, merge3(entry.spec, current.base, local, remote.data))
      current = { rev: remote.rev, base: remote.data }
      saveMeta(entry.name, current)
      meta = current
    }
  }
}

async function reconcile(entry: SyncEntry, remote: RemoteDoc | undefined): Promise<void> {
  const meta = loadMeta(entry.name)
  const local = entry.store.raw()
  if (!remote) {
    // Rien sur le serveur : on y met la copie locale (premier envoi).
    if (!meta || meta.rev !== 0 || !same(local, meta.base)) await push(entry, null)
    return
  }
  if (!meta) {
    // Premier passage sur cet appareil : la copie locale n'est qu'un exemple de départ, le serveur fait foi.
    apply(entry, remote.data)
    saveMeta(entry.name, { rev: remote.rev, base: entry.store.raw() })
    return
  }
  if (remote.rev === meta.rev) {
    if (!same(local, meta.base)) await push(entry, meta)
    return
  }
  if (same(local, meta.base)) {
    apply(entry, remote.data)
    saveMeta(entry.name, { rev: remote.rev, base: entry.store.raw() })
    return
  }
  apply(entry, merge3(entry.spec, meta.base, local, remote.data))
  const merged = { rev: remote.rev, base: remote.data }
  saveMeta(entry.name, merged)
  await push(entry, merged)
}

async function pullAll() {
  const { docs } = await api<{ docs: Record<string, RemoteDoc> }>('GET', '/api/sync')
  for (const entry of entries) await reconcile(entry, docs[entry.name])
}

async function pushDirty() {
  for (const entry of entries) if (isDirty(entry)) await push(entry, loadMeta(entry.name))
}

/** Une seule opération à la fois ; une demande pendant une opération est rejouée après. */
function run(kind: 'pull' | 'push'): Promise<void> {
  if (running) {
    if (again !== 'pull') again = kind
    return running
  }
  const s = authState().status
  if (s === 'guest' || s === 'expired' || s === 'checking') return Promise.resolve()
  setStatus({ state: 'syncing' })
  running = (kind === 'pull' ? pullAll() : pushDirty())
    .then(() => {
      setStatus({ state: 'idle', lastSync: Date.now() })
      if (authState().status === 'offline') void refreshAuth()
    })
    .catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 401) {
        markExpired()
        setStatus({ state: 'expired' })
      } else if (error instanceof ApiError && error.status === 0) {
        markOffline()
        setStatus({ state: 'offline' })
      } else {
        console.error(error)
        setStatus({ state: 'error' })
      }
    })
    .finally(() => {
      running = null
      refreshDirty()
      const next = again
      again = null
      if (next) void run(next)
    })
  return running
}

export const syncNow = () => run('pull')

/** Démarre la synchro d'un compte (sans effet en invité). */
export function startSync(list: SyncEntry[]): void {
  if (!userSpace() || entries.length > 0) return
  entries = list
  for (const entry of entries) {
    entry.store.subscribe(() => {
      if (applying) return
      refreshDirty()
      clearTimeout(timer)
      timer = setTimeout(() => void run('push'), PUSH_DELAY)
    })
  }
  refreshDirty()
  let previous = authState().status
  subscribeAuth(() => {
    const now = authState().status
    // Session vérifiée, ou retrouvée après une reconnexion : on synchronise.
    if (now === 'ok' && previous !== 'ok') void run('pull')
    if (now === 'expired') setStatus({ state: 'expired' })
    previous = now
  })
  window.addEventListener('online', () => void run('pull'))
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void run('pull')
  })
  setInterval(() => void run('pull'), PULL_EVERY)
  void refreshAuth()
}
