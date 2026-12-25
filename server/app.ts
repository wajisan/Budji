import type { Database } from 'bun:sqlite'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { join, normalize, sep } from 'node:path'
import { checkPassword, normalizeEmail, Sessions, temporaryPassword, toUser, Users, type User } from './auth'
import { HttpError, json, readCookie, readJson, sameOrigin } from './http'
import { RateLimiter } from './rateLimit'
import { Documents, isSyncKey, MAX_DOCUMENT } from './sync'
import { createConnect, createTokenStore } from './connect'
import { createDoorman } from './doorman'
import { handleMcp } from './mcp'

export type AppConfig = {
  db: Database
  /** Dossier du front construit (`dist/`) ; absent en dev (Vite sert le front). */
  distDir?: string
  /** Origines admises pour les requêtes qui modifient ; vide = même hôte que la requête. */
  allowedOrigins?: string[]
  /** Dossier de l'APK Android (`budji.apk` + `apk.json`, construits sur le poste de dev et commités). */
  apkDir?: string
  /** Cookie `Secure` (HTTPS). Faux seulement en dev sur http://localhost. */
  secureCookie?: boolean
  /** Jeton de l'API de comptes `/api/doorman/` ; absent : 404. */
  doormanToken?: string
  now?: () => number
}

const MINUTE = 60_000
const LOGIN_WINDOW = 15 * MINUTE
const LOGIN_MAX_PER_EMAIL = 5
const LOGIN_MAX_PER_IP = 20
const SIGNUP_WINDOW = 60 * MINUTE
const SIGNUP_MAX_PER_IP = 5
const SMALL_BODY = 4_096

type Ctx = { req: Request; url: URL; ip: string; params: string[] }
type Authed = Ctx & { user: User; tokenHash: string }

export function createApp(config: AppConfig) {
  const { db, distDir } = config
  const now = config.now ?? Date.now
  const users = new Users(db)
  const sessions = new Sessions(db)
  const docs = new Documents(db)
  const limiter = new RateLimiter(db)
  const allowed = config.allowedOrigins ?? []
  const secure = config.secureCookie ?? true
  const cookieName = secure ? '__Host-budji_session' : 'budji_session'
  const headers = securityHeaders(distDir)
  // MCP en lecture pour wajiflow : jeton donné par « Se connecter », lié au compte qui l'a autorisé.
  const mcpTokens = createTokenStore(db, 'bj_')
  const connect = createConnect({
    label: 'Budji',
    scope: 'lire ton budget, tes crédits et tes assurances (sans rien modifier)',
    currentUser: (req) => {
      const found = sessions.resolve(readCookie(req, cookieName), now())
      return found && !found.user.mustChangePassword ? found.user.id : null
    },
    loginUrl: () => '/connexion',
    issueToken: mcpTokens.issue,
    revokeToken: mcpTokens.revoke,
  })
  /** Compte du jeton MCP, s'il est toujours actif (un compte désactivé ou supprimé ne lit plus rien). */
  const mcpUser = (token: string) => {
    const id = mcpTokens.verify(token)
    return id && users.byId(id)?.status === 'active' ? id : null
  }

  const doorman = createDoorman({
    token: config.doormanToken,
    list: () => users.list(),
    get: (id) => users.byId(id),
    setStatus: (id, status) => users.setStatus(id, status, now()),
    resetPassword: async (id) => {
      const password = temporaryPassword()
      await users.setPassword(id, password, true)
      return password
    },
    closeSessions: (id) => sessions.revokeAll(id),
    attempts: { count: (scope, windowMs) => limiter.count(scope, windowMs, now()), hit: (scope) => limiter.hit(scope, now()) },
  })

  const sessionCookie = (token: string) =>
    `${cookieName}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${30 * 24 * 3600}${secure ? '; Secure' : ''}`
  const clearCookie = `${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? '; Secure' : ''}`

  function authed(ctx: Ctx, opts: { allowMustChange?: boolean } = {}): Authed {
    const found = sessions.resolve(readCookie(ctx.req, cookieName), now())
    if (!found) throw new HttpError(401, 'unauthenticated')
    if (found.user.mustChangePassword && !opts.allowMustChange) throw new HttpError(403, 'must_change_password')
    return { ...ctx, ...found }
  }

  function admin(ctx: Ctx): Authed {
    const a = authed(ctx)
    if (a.user.role !== 'admin') throw new HttpError(403, 'forbidden')
    return a
  }

  function tooMany(scope: string, max: number, windowMs: number) {
    if (limiter.count(scope, windowMs, now()) >= max) throw new HttpError(429, 'too_many_attempts', { retryAfterSeconds: Math.ceil(windowMs / 1000) })
  }

  const me = (user: User) => ({
    user: { id: user.id, email: user.email, role: user.role, mustChangePassword: user.mustChangePassword },
    ...(user.role === 'admin' ? { pendingCount: users.pendingCount() } : {}),
  })

  // --- Routes : [méthode, motif, gestionnaire]. `:x` capture un segment. ---
  type Handler = (ctx: Ctx) => Promise<Response> | Response
  const routes: [string, string, Handler][] = [
    ['GET', '/api/health', () => json({ ok: true })],

    ['GET', '/api/apk/info', async () => {
      const apk = config.apkDir ? Bun.file(join(config.apkDir, 'budji.apk')) : undefined
      if (!apk || !(await apk.exists())) return json({ available: false })
      const meta: object = await Bun.file(join(config.apkDir!, 'apk.json')).json().catch(() => ({}))
      return json({ ...meta, available: true, bytes: apk.size })
    }],

    ['GET', '/api/apk', async () => {
      const apk = config.apkDir ? Bun.file(join(config.apkDir, 'budji.apk')) : undefined
      if (!apk || !(await apk.exists())) throw new HttpError(404, 'not_found')
      return new Response(apk, {
        headers: {
          'Content-Type': 'application/vnd.android.package-archive',
          'Content-Disposition': 'attachment; filename="budji.apk"',
          'Cache-Control': 'no-cache',
        },
      })
    }],

    ['GET', '/api/auth/me', (ctx) => json(me(authed(ctx, { allowMustChange: true }).user))],

    [
      'POST',
      '/api/auth/signup',
      async (ctx) => {
        const body = await readJson(ctx.req, SMALL_BODY)
        const email = normalizeEmail(body.email)
        const password = checkPassword(body.password)
        tooMany(`signup:${ctx.ip}`, SIGNUP_MAX_PER_IP, SIGNUP_WINDOW)
        limiter.hit(`signup:${ctx.ip}`, now())
        // Même réponse que l'e-mail existe ou non : on ne dit pas qui a un compte.
        if (users.byEmail(email)) await Bun.password.hash(password)
        else await users.create(email, password, 'user', 'pending', now())
        return json({ status: 'requested' }, 202)
      },
    ],

    [
      'POST',
      '/api/auth/login',
      async (ctx) => {
        const body = await readJson(ctx.req, SMALL_BODY)
        const email = normalizeEmail(body.email)
        const password = typeof body.password === 'string' ? body.password.slice(0, 512) : ''
        tooMany(`login-ip:${ctx.ip}`, LOGIN_MAX_PER_IP, LOGIN_WINDOW)
        tooMany(`login-email:${email}`, LOGIN_MAX_PER_EMAIL, LOGIN_WINDOW)
        const row = await users.verify(email, password)
        if (!row) {
          limiter.hit(`login-ip:${ctx.ip}`, now())
          limiter.hit(`login-email:${email}`, now())
          throw new HttpError(401, 'invalid_credentials')
        }
        limiter.clear(`login-email:${email}`)
        // Le mot de passe est juste : on peut dire où en est le compte.
        if (row.status === 'pending') throw new HttpError(403, 'pending')
        if (row.status !== 'active') throw new HttpError(403, 'disabled')
        const token = sessions.create(row.id, ctx.req.headers.get('user-agent') ?? '', now())
        return json(me(toUser(row)), 200, { 'Set-Cookie': sessionCookie(token) })
      },
    ],

    [
      'POST',
      '/api/auth/logout',
      (ctx) => {
        const found = sessions.resolve(readCookie(ctx.req, cookieName), now())
        if (found) sessions.revoke(found.tokenHash)
        return json({ ok: true }, 200, { 'Set-Cookie': clearCookie })
      },
    ],

    [
      'POST',
      '/api/account/password',
      async (ctx) => {
        const a = authed(ctx, { allowMustChange: true })
        const body = await readJson(ctx.req, SMALL_BODY)
        const next = checkPassword(body.next)
        tooMany(`login-email:${a.user.email}`, LOGIN_MAX_PER_EMAIL, LOGIN_WINDOW)
        if (!(await users.verify(a.user.email, typeof body.current === 'string' ? body.current.slice(0, 512) : ''))) {
          limiter.hit(`login-email:${a.user.email}`, now())
          throw new HttpError(401, 'invalid_credentials')
        }
        await users.setPassword(a.user.id, next, false)
        // Un mot de passe changé ferme toutes les autres sessions (appareil perdu, mot de passe divulgué).
        sessions.revokeAll(a.user.id, a.tokenHash)
        return json({ ok: true })
      },
    ],

    ['GET', '/api/account/sessions', (ctx) => {
      const a = authed(ctx, { allowMustChange: true })
      return json({ sessions: sessions.list(a.user.id, a.tokenHash) })
    }],

    ['DELETE', '/api/account/sessions/:id', (ctx) => {
      const a = authed(ctx, { allowMustChange: true })
      if (!sessions.revokeById(a.user.id, ctx.params[0])) throw new HttpError(404, 'not_found')
      return json({ ok: true })
    }],

    [
      'DELETE',
      '/api/account',
      async (ctx) => {
        const a = authed(ctx)
        const body = await readJson(ctx.req, SMALL_BODY)
        if (a.user.role === 'admin') throw new HttpError(400, 'admin_cannot_delete_self')
        if (!(await users.verify(a.user.email, typeof body.password === 'string' ? body.password.slice(0, 512) : ''))) {
          limiter.hit(`login-email:${a.user.email}`, now())
          throw new HttpError(401, 'invalid_credentials')
        }
        users.delete(a.user.id) // sessions et documents suivent (ON DELETE CASCADE)
        return json({ ok: true }, 200, { 'Set-Cookie': clearCookie })
      },
    ],

    ['GET', '/api/admin/users', (ctx) => {
      admin(ctx)
      return json({ users: users.list() })
    }],

    [
      'POST',
      '/api/admin/users/:id/:action',
      async (ctx) => {
        const a = admin(ctx)
        const [id, action] = ctx.params
        const target = users.byId(id)
        if (!target) throw new HttpError(404, 'not_found')
        if (id === a.user.id) throw new HttpError(400, 'not_on_self')
        switch (action) {
          case 'approve':
          case 'enable':
            users.setStatus(id, 'active', now())
            return json({ ok: true })
          case 'reject':
          case 'disable':
            users.setStatus(id, action === 'reject' ? 'rejected' : 'disabled', now())
            sessions.revokeAll(id)
            return json({ ok: true })
          case 'reset-password': {
            const password = temporaryPassword()
            await users.setPassword(id, password, true)
            sessions.revokeAll(id)
            // Affiché une seule fois à l'admin, qui le transmet ; à changer à la connexion suivante.
            return json({ password })
          }
          default:
            throw new HttpError(404, 'not_found')
        }
      },
    ],

    ['DELETE', '/api/admin/users/:id', (ctx) => {
      const a = admin(ctx)
      const id = ctx.params[0]
      if (id === a.user.id) throw new HttpError(400, 'not_on_self')
      if (!users.byId(id)) throw new HttpError(404, 'not_found')
      users.delete(id)
      return json({ ok: true })
    }],

    ['GET', '/api/sync', (ctx) => json({ docs: docs.all(authed(ctx).user.id) })],

    [
      'PUT',
      '/api/sync/:key',
      async (ctx) => {
        const a = authed(ctx)
        const key = ctx.params[0]
        if (!isSyncKey(key)) throw new HttpError(404, 'unknown_key')
        const body = await readJson(ctx.req, MAX_DOCUMENT + 1_000)
        const baseRev = body.baseRev
        if (typeof baseRev !== 'number' || !Number.isInteger(baseRev) || baseRev < 0) throw new HttpError(400, 'bad_request')
        if (!('data' in body)) throw new HttpError(400, 'bad_request')
        const data = JSON.stringify(body.data)
        if (data.length > MAX_DOCUMENT) throw new HttpError(413, 'too_large')
        const result = docs.put(a.user.id, key, baseRev, data, now())
        return result.ok ? json({ rev: result.rev }) : json({ error: 'conflict', ...result.doc }, 409)
      },
    ],
  ]

  const compiled = routes.map(([method, pattern, handler]) => {
    const regex = new RegExp(`^${pattern.replace(/:[a-z]+/g, '([^/]+)')}$`)
    return { method, regex, handler }
  })

  async function handleApi(req: Request, url: URL, ip: string): Promise<Response> {
    try {
      if (req.method !== 'GET' && req.method !== 'HEAD' && !sameOrigin(req, allowed)) throw new HttpError(403, 'bad_origin')
      let pathMatched = false
      for (const route of compiled) {
        const m = route.regex.exec(url.pathname)
        if (!m) continue
        pathMatched = true
        if (route.method !== req.method) continue
        return await route.handler({ req, url, ip, params: m.slice(1).map(decodeURIComponent) })
      }
      throw new HttpError(pathMatched ? 405 : 404, pathMatched ? 'method_not_allowed' : 'not_found')
    } catch (error) {
      if (error instanceof HttpError) return json({ error: error.code, ...error.extra }, error.status)
      console.error(error)
      return json({ error: 'server_error' }, 500)
    }
  }

  function handleStatic(url: URL): Response {
    if (!distDir) return new Response('Not found', { status: 404 })
    let path = ''
    try {
      path = normalize(join(distDir, decodeURIComponent(url.pathname)))
    } catch {
      // chemin mal encodé : on sert l'app
    }
    if (path.startsWith(distDir + sep) && existsSync(path) && statSync(path).isFile()) {
      const immutable = url.pathname.startsWith('/assets/')
      return new Response(Bun.file(path), { headers: { 'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache' } })
    }
    // Application monopage : toute autre route renvoie index.html.
    return new Response(Bun.file(join(distDir, 'index.html')), { headers: { 'Cache-Control': 'no-cache', 'Content-Type': 'text/html; charset=utf-8' } })
  }

  return {
    async fetch(req: Request, ip: string): Promise<Response> {
      const url = new URL(req.url)
      if (url.pathname === '/mcp') return handleMcp(db, mcpUser, req)
      // Pages et échange de « Se connecter » : leur propre CSP (le formulaire renvoie vers wajiflow).
      const connected = await connect(req)
      if (connected) return connected
      // Avant le contrôle d'origine : appel de serveur à serveur, protégé par son jeton.
      const res = (await doorman(req, ip)) ?? (url.pathname.startsWith('/api/') ? await handleApi(req, url, ip) : handleStatic(url))
      for (const [name, value] of Object.entries(headers)) res.headers.set(name, value)
      return res
    },
    /** Ménage périodique : sessions expirées, vieux essais. */
    prune() {
      sessions.prune(now())
      limiter.prune(SIGNUP_WINDOW, now())
    },
  }
}

/** En-têtes de sécurité. Le script en ligne d'`index.html` (thème) est autorisé par son empreinte. */
function securityHeaders(distDir: string | undefined): Record<string, string> {
  const hashes: string[] = []
  const index = distDir ? join(distDir, 'index.html') : undefined
  if (index && existsSync(index)) {
    for (const m of readFileSync(index, 'utf8').matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)) {
      hashes.push(`'sha256-${new Bun.CryptoHasher('sha256').update(m[1]).digest('base64')}'`)
    }
  }
  const csp = [
    "default-src 'self'",
    `script-src 'self' ${hashes.join(' ')}`.trim(),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self' data:",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
  return {
    'Content-Security-Policy': csp,
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  }
}
