import { useSyncExternalStore } from 'react'

export type PersistedStore<T> = {
  get: () => T
  set: (next: T | ((current: T) => T)) => void
  subscribe: (listener: () => void) => () => void
  /** Hook React : se réabonne seul, ne re-rend que si la valeur change. */
  use: () => T
}

type Options<T> = {
  /** Clé localStorage. Chaque module garde la clé de son app d'origine pour rester compatible. */
  key: string
  /** Valide et répare ce qui a été lu (`null` si rien n'est stocké). Ne doit jamais lever. */
  read: (raw: unknown) => T
  /** Forme écrite sur le disque, si elle diffère de l'état en mémoire. */
  write?: (state: T) => unknown
}

/**
 * État persistant dans localStorage, partagé par tous les composants qui l'utilisent.
 * Lecture paresseuse au premier accès, écriture synchrone à chaque changement,
 * et suivi des modifications faites dans un autre onglet.
 */
export function createPersistedStore<T>({ key, read, write = (s) => s }: Options<T>): PersistedStore<T> {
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

  return { get, set, subscribe, use: () => useSyncExternalStore(subscribe, get) }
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
