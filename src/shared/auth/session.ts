import { useSyncExternalStore } from 'react'
import { enterSpace, saveSpace, userSpace, wipeUserData, type Role } from '../storage/space'
import { api, ApiError } from './api'

export type AuthUser = { id: string; email: string; role: Role; mustChangePassword: boolean }

/**
 * - `guest` : mode invité, aucun appel au serveur ;
 * - `checking` : session en cours de vérification au démarrage ;
 * - `ok` : connecté ; `offline` : serveur injoignable, l'app travaille sur la copie locale ;
 * - `expired` : session expirée ou révoquée, il faut se reconnecter (la copie locale est gardée).
 */
export type AuthState = { status: 'guest' | 'checking' | 'ok' | 'offline' | 'expired'; user?: AuthUser; pendingCount?: number }

type MeResponse = { user: AuthUser; pendingCount?: number }

const space = userSpace()
let state: AuthState = space ? { status: 'checking', user: { id: space.id, email: space.email, role: space.role, mustChangePassword: false } } : { status: 'guest' }
const listeners = new Set<() => void>()

function setState(next: AuthState) {
  state = next
  listeners.forEach((l) => l())
}

export const authState = () => state
export function subscribeAuth(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
export const useAuth = () => useSyncExternalStore(subscribeAuth, authState)

function accept(me: MeResponse) {
  saveSpace({ mode: 'user', id: me.user.id, email: me.user.email, role: me.user.role })
  setState({ status: 'ok', user: me.user, pendingCount: me.pendingCount })
}

/** Signale une session refusée par le serveur (401) : l'utilisateur doit se reconnecter. */
export function markExpired() {
  if (state.status !== 'guest') setState({ ...state, status: 'expired' })
}

export function markOffline() {
  if (state.status === 'checking' || state.status === 'ok') setState({ ...state, status: 'offline' })
}

/** Vérifie la session au démarrage et à la demande (compteur de demandes en attente de l'admin). */
export async function refreshAuth(): Promise<void> {
  if (!userSpace()) return
  try {
    accept(await api<MeResponse>('GET', '/api/auth/me'))
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) markExpired()
    else markOffline()
  }
}

/**
 * Connexion. Même compte que la copie locale (session expirée) : on reprend sans recharger.
 * Autre compte, ou depuis l'invité : on change d'espace et l'app se recharge.
 */
export async function login(email: string, password: string): Promise<AuthUser> {
  const me = await api<MeResponse>('POST', '/api/auth/login', { email, password })
  const to = me.user.mustChangePassword ? '/compte' : '/'
  if (userSpace()?.id === me.user.id) {
    accept(me)
    return me.user
  }
  enterSpace({ mode: 'user', id: me.user.id, email: me.user.email, role: me.user.role }, to)
  return me.user
}

export async function signup(email: string, password: string): Promise<void> {
  await api('POST', '/api/auth/signup', { email, password })
}

/** Déconnexion : ferme la session et efface la copie locale du compte (appareil partagé). */
export async function logout(): Promise<void> {
  const user = userSpace()
  await api('POST', '/api/auth/logout').catch(() => undefined)
  if (user) wipeUserData(user.id)
  enterSpace(null)
}

/** Passe en mode invité (données sur cet appareil seulement). */
export function chooseGuest(): void {
  enterSpace({ mode: 'guest' })
}

export async function changePassword(current: string, next: string): Promise<void> {
  await api('POST', '/api/account/password', { current, next })
  if (state.user) setState({ ...state, user: { ...state.user, mustChangePassword: false } })
}
