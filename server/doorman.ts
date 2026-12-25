/**
 * API de comptes pour Doorman (même fichier dans chaque app de waji).
 *
 * Doorman, l'app qui gère les comptes de toutes les apps, appelle ces routes de serveur à serveur ; l'app, elle,
 * ne connaît ni son adresse ni son existence : si Doorman tombe, rien ne change ici.
 *
 *   GET  /api/doorman/v1/users               {users: [{id, email, role, status, createdAt, approvedAt, lastSeenAt}]}
 *   POST /api/doorman/v1/users/:id/approve   accepter ; /reject : refuser (ferme les sessions)
 *
 * `Authorization: Bearer <DOORMAN_TOKEN>`, un jeton par app. Sans cette variable, toutes les routes répondent 404.
 * Ni cookie ni `Origin` : le jeton est la seule preuve, donc un autre site ne peut rien faire faire à un navigateur.
 * Ces routes, et elles seules, échappent au contrôle d'origine de l'app. Dates en millisecondes.
 */
import { createHash, timingSafeEqual } from 'node:crypto'

export interface DoormanUser {
  id: string
  email: string
  role: string
  /** 'pending' | 'active' | 'rejected' | 'disabled' */
  status: string
  createdAt: number
  approvedAt: number | null
  lastSeenAt: number | null
}

export interface DoormanHooks {
  /** Jeton attendu (`DOORMAN_TOKEN`) ; absent ou trop court : l'API n'existe pas. */
  token: string | undefined
  list: () => DoormanUser[]
  get: (id: string) => { role: string } | null
  setStatus: (id: string, status: 'active' | 'rejected') => void
  closeSessions: (id: string) => void
  /** Essais ratés d'une portée dans la fenêtre glissante. */
  attempts: { count: (scope: string, windowMs: number) => number; hit: (scope: string) => unknown }
}

export const DOORMAN_PREFIX = '/api/doorman/'
export const DOORMAN_TOKEN_MIN = 32
const WINDOW = 15 * 60_000
/** Au-dessus d'une relève par minute avec un jeton périmé (15 par fenêtre) : le corriger dans Doorman suffit. */
const MAX_FAILURES = 30
const ROUTE = /^\/api\/doorman\/v1\/users(?:\/([^/]+)\/([a-z-]+))?$/

const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
const digest = (value: string) => createHash('sha256').update(value).digest()

export function createDoorman(hooks: DoormanHooks) {
  if (hooks.token && hooks.token.length < DOORMAN_TOKEN_MIN) console.warn(`DOORMAN_TOKEN ignoré : moins de ${DOORMAN_TOKEN_MIN} caractères`)
  const expected = hooks.token && hooks.token.length >= DOORMAN_TOKEN_MIN ? digest(hooks.token) : null

  function act(id: string, action: string): Response {
    if (action !== 'approve' && action !== 'reject') return reply({ error: 'not_found' }, 404)
    const user = hooks.get(id)
    if (!user) return reply({ error: 'unknown_user' }, 404)
    if (user.role === 'admin') return reply({ error: 'admin_account' }, 409)
    hooks.setStatus(id, action === 'approve' ? 'active' : 'rejected')
    if (action === 'reject') hooks.closeSessions(id)
    return reply({ ok: true })
  }

  /** Répond aux routes de Doorman ; `null` pour toute autre requête. */
  return function handleDoorman(req: Request, ip: string): Response | null {
    const { pathname } = new URL(req.url)
    if (!pathname.startsWith(DOORMAN_PREFIX)) return null
    if (!expected) return reply({ error: 'not_found' }, 404)
    const scope = `doorman:${ip}`
    if (hooks.attempts.count(scope, WINDOW) >= MAX_FAILURES) return reply({ error: 'too_many_attempts' }, 429)
    const given = /^Bearer (.+)$/i.exec(req.headers.get('authorization') ?? '')?.[1] ?? ''
    // Comparer des empreintes : même longueur, même durée, quel que soit le jeton présenté.
    if (!timingSafeEqual(digest(given), expected)) {
      hooks.attempts.hit(scope)
      return reply({ error: 'unauthorized' }, 401)
    }
    const match = ROUTE.exec(pathname)
    if (!match) return reply({ error: 'not_found' }, 404)
    const [, id, action] = match
    if (req.method !== (id ? 'POST' : 'GET')) return reply({ error: 'method_not_allowed' }, 405)
    if (id && action) return act(id, action)
    // Champs recopiés un à un : une colonne ajoutée à `users` ne sort jamais d'ici par accident.
    return reply({
      users: hooks.list().map((u) => ({
        id: u.id, email: u.email, role: u.role, status: u.status, createdAt: u.createdAt, approvedAt: u.approvedAt, lastSeenAt: u.lastSeenAt,
      })),
    })
  }
}
