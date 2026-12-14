import { beforeEach, describe, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { Users } from './auth'
import { createApp } from './app'
import { migrate } from './db'

const ORIGIN = 'http://budji.test'
const PASSWORD = 'correct horse battery'

let db: Database
let app: ReturnType<typeof createApp>
let clock: number

beforeEach(() => {
  db = new Database(':memory:', { strict: true })
  migrate(db)
  clock = 1_700_000_000_000
  app = createApp({ db, secureCookie: false, now: () => clock })
})

type Call = { status: number; body: Record<string, any>; cookie?: string }

async function call(method: string, path: string, body?: unknown, opts: { cookie?: string; origin?: string | null; ip?: string } = {}): Promise<Call> {
  const headers: Record<string, string> = { host: 'budji.test' }
  if (opts.origin !== null && method !== 'GET') headers.origin = opts.origin ?? ORIGIN
  if (body !== undefined) headers['content-type'] = 'application/json'
  if (opts.cookie) headers.cookie = opts.cookie
  const res = await app.fetch(new Request(`${ORIGIN}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), opts.ip ?? '1.2.3.4')
  const setCookie = res.headers.get('set-cookie')
  return { status: res.status, body: (await res.json()) as Record<string, any>, cookie: setCookie?.split(';')[0] }
}

async function adminUser() {
  await new Users(db).create('dev@wajitech.fr', PASSWORD, 'admin', 'active')
  const login = await call('POST', '/api/auth/login', { email: 'dev@wajitech.fr', password: PASSWORD })
  return login.cookie!
}

async function activeUser(email = 'ami@example.fr') {
  await call('POST', '/api/auth/signup', { email, password: PASSWORD })
  const id = new Users(db).byEmail(email)!.id
  new Users(db).setStatus(id, 'active')
  const login = await call('POST', '/api/auth/login', { email, password: PASSWORD })
  return { id, cookie: login.cookie! }
}

describe('inscription et validation', () => {
  test('une inscription reste en attente jusqu’à validation par l’admin', async () => {
    const admin = await adminUser()
    expect((await call('POST', '/api/auth/signup', { email: 'Ami@Example.fr ', password: PASSWORD })).status).toBe(202)
    expect((await call('POST', '/api/auth/login', { email: 'ami@example.fr', password: PASSWORD })).body.error).toBe('pending')

    const me = await call('GET', '/api/auth/me', undefined, { cookie: admin })
    expect(me.body.pendingCount).toBe(1)
    const list = await call('GET', '/api/admin/users', undefined, { cookie: admin })
    const pending = list.body.users.find((u: any) => u.email === 'ami@example.fr')
    expect(pending.status).toBe('pending')

    expect((await call('POST', `/api/admin/users/${pending.id}/approve`, undefined, { cookie: admin })).status).toBe(200)
    const login = await call('POST', '/api/auth/login', { email: 'ami@example.fr', password: PASSWORD })
    expect(login.status).toBe(200)
    expect(login.body.user.email).toBe('ami@example.fr')
  })

  test('même réponse qu’une adresse soit déjà prise ou non', async () => {
    await adminUser()
    const taken = await call('POST', '/api/auth/signup', { email: 'dev@wajitech.fr', password: 'autre mot de passe long' })
    expect(taken.status).toBe(202)
    expect(taken.body).toEqual({ status: 'requested' })
    // le compte existant n'est pas touché
    expect((await call('POST', '/api/auth/login', { email: 'dev@wajitech.fr', password: PASSWORD })).status).toBe(200)
  })

  test('mot de passe trop court et e-mail invalide refusés', async () => {
    expect((await call('POST', '/api/auth/signup', { email: 'a@b.fr', password: 'court' })).body.error).toBe('password_too_short')
    expect((await call('POST', '/api/auth/signup', { email: 'pas-un-email', password: PASSWORD })).body.error).toBe('invalid_email')
  })

  test('un utilisateur ordinaire n’a pas accès à l’administration', async () => {
    const { cookie } = await activeUser()
    expect((await call('GET', '/api/admin/users', undefined, { cookie })).status).toBe(403)
  })

  test('un compte refusé ou désactivé ne se connecte plus et perd ses sessions', async () => {
    const admin = await adminUser()
    const { id, cookie } = await activeUser()
    await call('POST', `/api/admin/users/${id}/disable`, undefined, { cookie: admin })
    expect((await call('GET', '/api/auth/me', undefined, { cookie })).status).toBe(401)
    expect((await call('POST', '/api/auth/login', { email: 'ami@example.fr', password: PASSWORD })).body.error).toBe('disabled')
  })

  test('l’admin ne peut pas agir sur son propre compte', async () => {
    const admin = await adminUser()
    const id = new Users(db).byEmail('dev@wajitech.fr')!.id
    expect((await call('POST', `/api/admin/users/${id}/disable`, undefined, { cookie: admin })).body.error).toBe('not_on_self')
  })
})

describe('sessions', () => {
  test('connexion, session, déconnexion', async () => {
    const { cookie } = await activeUser()
    expect(cookie).toMatch(/^budji_session=/)
    expect((await call('GET', '/api/auth/me', undefined, { cookie })).body.user.email).toBe('ami@example.fr')
    await call('POST', '/api/auth/logout', undefined, { cookie })
    expect((await call('GET', '/api/auth/me', undefined, { cookie })).status).toBe(401)
  })

  test('seul le hash du jeton est stocké', async () => {
    const { cookie } = await activeUser()
    const token = cookie.split('=')[1]
    const stored = db.query<{ token_hash: string }, []>('SELECT token_hash FROM sessions').all()
    expect(stored.some((s) => s.token_hash === token)).toBe(false)
  })

  test('une session expire après 30 jours sans usage', async () => {
    const { cookie } = await activeUser()
    clock += 31 * 24 * 3600 * 1000
    expect((await call('GET', '/api/auth/me', undefined, { cookie })).status).toBe(401)
  })

  test('changer son mot de passe ferme les autres sessions', async () => {
    const { cookie } = await activeUser()
    const other = (await call('POST', '/api/auth/login', { email: 'ami@example.fr', password: PASSWORD })).cookie!
    const res = await call('POST', '/api/account/password', { current: PASSWORD, next: 'un tout nouveau secret' }, { cookie })
    expect(res.status).toBe(200)
    expect((await call('GET', '/api/auth/me', undefined, { cookie })).status).toBe(200)
    expect((await call('GET', '/api/auth/me', undefined, { cookie: other })).status).toBe(401)
  })

  test('liste et fermeture à distance des appareils', async () => {
    const { cookie } = await activeUser()
    const other = (await call('POST', '/api/auth/login', { email: 'ami@example.fr', password: PASSWORD })).cookie!
    const list = await call('GET', '/api/account/sessions', undefined, { cookie })
    expect(list.body.sessions).toHaveLength(2)
    const remote = list.body.sessions.find((s: any) => !s.current)
    expect((await call('DELETE', `/api/account/sessions/${remote.id}`, undefined, { cookie })).status).toBe(200)
    expect((await call('GET', '/api/auth/me', undefined, { cookie: other })).status).toBe(401)
  })

  test('mot de passe temporaire donné par l’admin : à changer avant toute synchro', async () => {
    const admin = await adminUser()
    const { id } = await activeUser()
    const reset = await call('POST', `/api/admin/users/${id}/reset-password`, undefined, { cookie: admin })
    const temp = reset.body.password as string
    expect(temp).toHaveLength(20)
    const login = await call('POST', '/api/auth/login', { email: 'ami@example.fr', password: temp })
    expect(login.body.user.mustChangePassword).toBe(true)
    expect((await call('GET', '/api/sync', undefined, { cookie: login.cookie })).body.error).toBe('must_change_password')
    await call('POST', '/api/account/password', { current: temp, next: 'mon nouveau secret' }, { cookie: login.cookie })
    expect((await call('GET', '/api/sync', undefined, { cookie: login.cookie })).status).toBe(200)
  })
})

describe('protections', () => {
  test('limitation des essais de connexion par e-mail', async () => {
    await activeUser()
    for (let i = 0; i < 5; i++) expect((await call('POST', '/api/auth/login', { email: 'ami@example.fr', password: 'mauvais mot de passe' })).status).toBe(401)
    // même le bon mot de passe est refusé tant que la fenêtre court
    expect((await call('POST', '/api/auth/login', { email: 'ami@example.fr', password: PASSWORD })).status).toBe(429)
    clock += 16 * 60 * 1000
    expect((await call('POST', '/api/auth/login', { email: 'ami@example.fr', password: PASSWORD })).status).toBe(200)
  })

  test('limitation des inscriptions par IP', async () => {
    for (let i = 0; i < 5; i++) expect((await call('POST', '/api/auth/signup', { email: `x${i}@ex.fr`, password: PASSWORD })).status).toBe(202)
    expect((await call('POST', '/api/auth/signup', { email: 'x9@ex.fr', password: PASSWORD })).status).toBe(429)
    expect((await call('POST', '/api/auth/signup', { email: 'x9@ex.fr', password: PASSWORD }, { ip: '5.6.7.8' })).status).toBe(202)
  })

  test('requête qui modifie sans Origin ou d’une autre origine : refusée (CSRF)', async () => {
    expect((await call('POST', '/api/auth/login', { email: 'a@b.fr', password: PASSWORD }, { origin: null })).body.error).toBe('bad_origin')
    expect((await call('POST', '/api/auth/login', { email: 'a@b.fr', password: PASSWORD }, { origin: 'https://evil.example' })).body.error).toBe('bad_origin')
  })

  test('corps non JSON refusé', async () => {
    const res = await app.fetch(
      new Request(`${ORIGIN}/api/auth/login`, { method: 'POST', headers: { host: 'budji.test', origin: ORIGIN, 'content-type': 'application/x-www-form-urlencoded' }, body: 'email=a' }),
      '1.1.1.1',
    )
    expect(res.status).toBe(415)
  })

  test('en-têtes de sécurité sur chaque réponse', async () => {
    const res = await app.fetch(new Request(`${ORIGIN}/api/health`, { headers: { host: 'budji.test' } }), '1.1.1.1')
    expect(res.headers.get('content-security-policy')).toContain("frame-ancestors 'none'")
    expect(res.headers.get('x-content-type-options')).toBe('nosniff')
  })
})

describe('APK', () => {
  test('sans APK publié : indisponible', async () => {
    expect((await call('GET', '/api/apk/info')).body).toEqual({ available: false })
    expect((await call('GET', '/api/apk')).status).toBe(404)
  })

  test('APK du dépôt : version et téléchargement', async () => {
    const withApk = createApp({ db, secureCookie: false, apkDir: `${import.meta.dir}/../android` })
    const info = await withApk.fetch(new Request(`${ORIGIN}/api/apk/info`, { headers: { host: 'budji.test' } }), '1.1.1.1')
    expect(await info.json()).toMatchObject({ available: true, version: expect.any(String), build: expect.any(Number) })
    const apk = await withApk.fetch(new Request(`${ORIGIN}/api/apk`, { headers: { host: 'budji.test' } }), '1.1.1.1')
    expect(apk.headers.get('content-type')).toBe('application/vnd.android.package-archive')
  })
})

describe('synchro', () => {
  test('sans session : 401', async () => {
    expect((await call('GET', '/api/sync')).status).toBe(401)
  })

  test('écriture conditionnelle par révision, conflit renvoyé avec la version du serveur', async () => {
    const { cookie } = await activeUser()
    expect((await call('GET', '/api/sync', undefined, { cookie })).body.docs).toEqual({})
    expect((await call('PUT', '/api/sync/tables', { baseRev: 0, data: [{ id: 'a' }] }, { cookie })).body.rev).toBe(1)
    expect((await call('PUT', '/api/sync/tables', { baseRev: 1, data: [{ id: 'b' }] }, { cookie })).body.rev).toBe(2)
    const conflict = await call('PUT', '/api/sync/tables', { baseRev: 1, data: [{ id: 'c' }] }, { cookie })
    expect(conflict.status).toBe(409)
    expect(conflict.body).toMatchObject({ rev: 2, data: [{ id: 'b' }] })
    expect((await call('GET', '/api/sync', undefined, { cookie })).body.docs.tables).toEqual({ rev: 2, data: [{ id: 'b' }] })
  })

  test('chaque utilisateur ne voit que ses documents', async () => {
    const a = await activeUser('a@ex.fr')
    const b = await activeUser('b@ex.fr')
    await call('PUT', '/api/sync/credits', { baseRev: 0, data: ['secret'] }, { cookie: a.cookie })
    expect((await call('GET', '/api/sync', undefined, { cookie: b.cookie })).body.docs).toEqual({})
  })

  test('clé inconnue refusée', async () => {
    const { cookie } = await activeUser()
    expect((await call('PUT', '/api/sync/theme', { baseRev: 0, data: 'dark' }, { cookie })).status).toBe(404)
  })

  test('supprimer son compte efface ses documents', async () => {
    const { id, cookie } = await activeUser()
    await call('PUT', '/api/sync/cranr', { baseRev: 0, data: {} }, { cookie })
    expect((await call('DELETE', '/api/account', { password: PASSWORD }, { cookie })).status).toBe(200)
    expect(db.query('SELECT * FROM documents WHERE user_id = ?').all(id)).toEqual([])
  })
})
