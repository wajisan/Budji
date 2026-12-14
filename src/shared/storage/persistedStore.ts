import { useSyncExternalStore } from 'react'
import { spaceKey } from './space'

export type PersistedStore<T> = {
  get: () => T
  set: (next: T | ((current: T) => T)) => void
  subscribe: (listener: () => void) => () => void
  /** Hook React : se réabonne seul, ne re-rend que si la valeur change. */
  use: () => T
  /** Clé localStorage réelle (préfixée par l'espace du compte, sauf store `device`). */
  key: string
  /** Forme écrite sur le disque : ce que la synchro envoie au serveur. */
  raw: () => unknown
  /** Remplace l'état par une forme brute (reçue du serveur), relue et réparée par `read`. */
  replace: (raw: unknown) => void
}

type Options<T> = {
  /** Clé localStorage. Chaque module garde la clé de son app d'origine pour rester compatible. */
  key: string
  /** Valide et répare ce qui a été lu (`null` si rien n'est stocké). Ne doit jamais lever. */
  read: (raw: unknown) => T
  /** Forme écrite sur le disque, si elle diffère de l'état en mémoire. */
  write?: (state: T) => unknown
  /** Réglage propre à l'appareil (thème) : même clé quel que soit le compte, jamais synchronisé. */
  device?: boolean
}

/**
 * État persistant dans localStorage, partagé par tous les composants qui l'utilisent.
 * Lecture paresseuse au premier accès, écriture synchrone à chaque changement,
 * et suivi des modifications faites dans un autre onglet.
 */
export function createPersistedStore<T>({ key: baseKey, read, write = (s) => s, device = false }: Options<T>): PersistedStore<T> {
  const key = device ? baseKey : spaceKey(baseKey)
  let state: T | undefined
  const listeners = new Set<() => void>()

  const load = (): T => read(parse(safeGet(key)))
  const get = (): T => (state ??= load())
  const emit = () => listeners.forEach((listener) => listener())

  const set: PersistedStore<T>['set'] = (next) => {
    const current = get()
    const value = typeof next === 'function' ? (next as (c: T) => T)(current) : next
    if (Object.is(value, current)) return
    state = value
    safeSet(key, JSON.stringify(write(value)))
    emit()
  }

  const subscribe = (listener: () => void) => {
    if (listeners.size === 0) window.addEventListener('storage', onStorage)
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
      if (listeners.size === 0) window.removeEventListener('storage', onStorage)
    }
  }

  function onStorage(event: StorageEvent) {
    if (event.key !== key) return
    state = load()
    emit()
  }

  const replace = (raw: unknown) => {
    state = read(raw)
    safeSet(key, JSON.stringify(write(state)))
    emit()
  }

  return { get, set, subscribe, use: () => useSyncExternalStore(subscribe, get), key, raw: () => write(get()), replace }
}

function parse(raw: string | null): unknown {
  if (raw === null) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Stockage plein ou interdit (navigation privée) : l'app continue en mémoire.
  }
}
