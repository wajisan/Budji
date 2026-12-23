/**
 * « Se connecter » depuis wajiflow (même fichier dans chaque app de waji).
 *
 * 1. wajiflow ouvre `GET /connect?client=wajiflow&redirect=<callback>&state=<s>` dans un onglet ;
 * 2. la page demande « Autoriser wajiflow ? » (après connexion, si l'app a des comptes) ;
 * 3. `POST /connect` (même origine) renvoie vers `<callback>?code=…&state=…`, code à usage unique (60 s) ;
 * 4. le serveur de wajiflow échange le code : `POST /api/mcp/token {code}` → `{token}` (jeton MCP) ;
 * 5. « Déconnecter » : `DELETE /api/mcp/token` avec `Authorization: Bearer <jeton>` le révoque.
 *
 * `/connect` ne doit jamais être servi par un service worker : si l'app en a un, il laisse passer
 * cette navigation jusqu'au serveur (comme `/api/`).
 *
 * L'adresse de retour doit être sur une origine autorisée (`WAJIFLOW_ORIGINS`, défaut
 * https://wajiflow.wajitech.fr) et finir par `/api/connectors/<id>/callback`.
 */
import type { Database } from 'bun:sqlite'
import { createHash, randomBytes } from 'node:crypto'

export interface ConnectHooks {
  /** Nom affiché (« Budji »). */
  label: string
  /** Ce que wajiflow pourra faire (« lire ton budget, tes crédits et tes assurances »). */
  scope: string
  /** Utilisateur pour qui le jeton est créé ; `null` = pas connecté. */
  currentUser: (req: Request) => string | null | Promise<string | null>
  /** Page de connexion de l'app, qui revient ensuite à `returnTo`. */
  loginUrl?: (returnTo: string) => string
  issueToken: (userId: string) => string
  revokeToken: (token: string) => boolean
}

const CODE_TTL_MS = 60_000
const CALLBACK = /^\/api\/connectors\/[a-z0-9-]+\/callback$/

export function allowedOrigins(env = process.env.WAJIFLOW_ORIGINS): string[] {
  return (env ?? 'https://wajiflow.wajitech.fr').split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean)
}

/** L'adresse de retour, si elle est autorisée. */
export function checkRedirect(raw: string | null, origins: string[]): URL | null {
  if (!raw) return null
  const url = URL.parse(raw)
  if (!url || !origins.includes(url.origin) || !CALLBACK.test(url.pathname) || url.search || url.hash) return null
  return url
}

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

/** CSP propre aux pages /connect : le formulaire renvoie (303) vers wajiflow, que `form-action` doit admettre. */
function page(title: string, body: string, status = 200, origins: string[] = []): Response {
  const html = `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)}</title><style>
body{font:16px/1.5 system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;background:#fff;color:#111}
@media(prefers-color-scheme:dark){body{background:#121212;color:#f2f2f2}.ghost{color:#f2f2f2!important;border-color:#484848!important}}
main{max-width:380px;padding:24px;text-align:center}h1{font-size:22px;margin:0 0 8px}p{color:#888;margin:0 0 20px}
form,.row{display:flex;gap:8px;justify-content:center}button,a.btn{height:42px;padding:0 18px;border-radius:10px;font:inherit;font-weight:600;cursor:pointer;text-decoration:none;display:inline-flex;align-items:center}
.primary{background:#111;color:#fff;border:0}@media(prefers-color-scheme:dark){.primary{background:#f2f2f2;color:#121212}}
.ghost{background:none;color:#111;border:1px solid #ccc}</style><main>${body}</main></html>`
  const csp = `default-src 'none'; style-src 'unsafe-inline'; form-action 'self' ${origins.join(' ')}; frame-ancestors 'none'; base-uri 'none'`
  return new Response(html, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'x-frame-options': 'DENY', 'content-security-policy': csp },
  })
}

const sameOrigin = (req: Request) => {
  const origin = req.headers.get('origin')
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host')
  return origin !== null && URL.parse(origin)?.host === host
}

export function createConnect(hooks: ConnectHooks, origins = allowedOrigins()) {
  const codes = new Map<string, { userId: string; exp: number }>()

  const form = (redirect: string, state: string) => `<h1>Autoriser wajiflow ?</h1>
<p>wajiflow pourra ${escape(hooks.scope)}. Tu pourras le déconnecter depuis wajiflow.</p>
<form method="post" action="/connect">
<input type="hidden" name="redirect" value="${escape(redirect)}"><input type="hidden" name="state" value="${escape(state)}">
<button class="ghost" name="decision" value="deny">Refuser</button><button class="primary" name="decision" value="allow">Autoriser</button></form>`

  async function show(req: Request, url: URL) {
    const redirect = checkRedirect(url.searchParams.get('redirect'), origins)
    const state = url.searchParams.get('state') ?? ''
    if (!redirect || !state) return page('Lien invalide', '<h1>Lien invalide</h1><p>Relance « Se connecter » depuis wajiflow.</p>', 400)
    const user = await hooks.currentUser(req)
    if (!user) {
      const login = hooks.loginUrl?.(`/connect${url.search}`)
      return page('Connexion', `<h1>Connecte-toi à ${escape(hooks.label)}</h1><p>Dans un nouvel onglet, puis reviens ici et recharge la page.</p>
<div class="row">${login ? `<a class="btn primary" href="${escape(login)}" target="_blank" rel="noopener">Se connecter</a>` : ''}<a class="btn ghost" href="/connect${escape(url.search)}">Recharger</a></div>`)
    }
    return page('Autoriser wajiflow', form(redirect.href, state), 200, origins)
  }

  async function decide(req: Request) {
    if (!sameOrigin(req)) return page('Refusé', '<h1>Requête refusée</h1>', 403)
    const data = await req.formData().catch(() => null)
    const redirect = checkRedirect(String(data?.get('redirect') ?? ''), origins)
    const state = String(data?.get('state') ?? '')
    if (!redirect || !state) return page('Lien invalide', '<h1>Lien invalide</h1>', 400)
    const back = new URL(redirect)
    back.searchParams.set('state', state)
    if (data?.get('decision') === 'allow') {
      const user = await hooks.currentUser(req)
      if (!user) return page('Connexion', `<h1>Session expirée</h1><p>Reconnecte-toi à ${escape(hooks.label)}.</p>`, 401)
      const now = Date.now()
      for (const [k, v] of codes) if (v.exp < now) codes.delete(k)
      const code = randomBytes(32).toString('base64url')
      codes.set(code, { userId: user, exp: now + CODE_TTL_MS })
      back.searchParams.set('code', code)
    } else back.searchParams.set('error', 'denied')
    return new Response(null, { status: 303, headers: { location: back.href, 'cache-control': 'no-store' } })
  }

  async function exchange(req: Request) {
    const body = (await req.json().catch(() => null)) as { code?: unknown } | null
    const code = typeof body?.code === 'string' ? body.code : ''
    const entry = codes.get(code)
    codes.delete(code)
    if (!entry || entry.exp < Date.now()) return Response.json({ error: 'code invalide ou expiré' }, { status: 400 })
    return Response.json({ token: hooks.issueToken(entry.userId) })
  }

  function revoke(req: Request) {
    const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? ''
    return hooks.revokeToken(token) ? Response.json({ ok: true }) : Response.json({ error: 'jeton inconnu' }, { status: 404 })
  }

  /** Répond aux routes du protocole ; `null` pour toute autre requête. */
  return function handleConnect(req: Request): Promise<Response> | Response | null {
    const url = new URL(req.url)
    if (url.pathname === '/connect') {
      if (req.method === 'GET') return show(req, url)
      if (req.method === 'POST') return decide(req)
      return new Response(null, { status: 405 })
    }
    if (url.pathname === '/api/mcp/token') {
      if (req.method === 'POST') return exchange(req)
      if (req.method === 'DELETE') return revoke(req)
      return new Response(null, { status: 405 })
    }
    return null
  }
}

/** Jetons MCP en base (empreinte SHA-256 seulement), pour les apps qui n'en ont pas déjà. */
export function createTokenStore(db: Database, prefix: string) {
  db.run(`CREATE TABLE IF NOT EXISTS mcp_tokens (hash TEXT PRIMARY KEY, user_id TEXT NOT NULL,
    created_at INTEGER NOT NULL, last_used_at INTEGER)`)
  const hash = (t: string) => createHash('sha256').update(t).digest('hex')
  return {
    issue(userId: string): string {
      const token = `${prefix}${randomBytes(32).toString('base64url')}`
      db.query('INSERT INTO mcp_tokens (hash, user_id, created_at) VALUES (?, ?, ?)').run(hash(token), userId, Date.now())
      return token
    },
    /** Utilisateur du jeton, ou `null`. */
    verify(token: string): string | null {
      if (!token) return null
      const row = db.query<{ user_id: string }, [string]>('SELECT user_id FROM mcp_tokens WHERE hash = ?').get(hash(token))
      if (row) db.query('UPDATE mcp_tokens SET last_used_at = ? WHERE hash = ?').run(Date.now(), hash(token))
      return row?.user_id ?? null
    },
    revoke(token: string): boolean {
      return db.query('DELETE FROM mcp_tokens WHERE hash = ?').run(hash(token)).changes > 0
    },
  }
}
