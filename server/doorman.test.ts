/** Contrat de l'API de Doorman (même fichier dans chaque app de waji). */
import { Database } from 'bun:sqlite'
import { beforeEach, expect, test } from 'bun:test'
import { createApp } from './app.ts'
import { Users } from './auth.ts'
import { migrate } from './db.ts'

const ORIGIN = 'http://app.test'
const PASSWORD = 'correct horse battery'
const TOKEN = 'jeton-de-test-de-plus-de-32-caracteres'
const USERS = '/api/doorman/v1/users'
const HOUR = 3_600_000

let db: Database
let clock: number
let app: ReturnType<typeof createApp>

beforeEach(() => {
  db = new Database(':memory:', { strict: true })
  migrate(db)
  clock = 1_800_000_000_000
  app = createApp({ db, secureCookie: false, doormanToken: TOKEN, now: () => clock })
})

type Opts = { token?: string | null; ip?: string; via?: typeof app }
async function doorman(method: string, path: string, { token = TOKEN, ip = '9.9.9.9', via = app }: Opts = {}) {
  const headers: Record<string, string> = token === null ? {} : { authorization: `Bearer ${token}` }
  const res = await via.fetch(new Request(`${ORIGIN}${path}`, { method, headers }), ip)
  return { status: res.status, body: (await res.json()) as Record<string, any>, cache: res.headers.get('cache-control') }
}

/** L'app vue par un navigateur : cookie et `Origin`. */
async function browser(method: string, path: string, body?: unknown, cookie?: string) {
  const headers: Record<string, string> = { host: 'app.test', origin: ORIGIN, 'content-type': 'application/json' }
  if (cookie) headers.cookie = cookie
  const res = await app.fetch(new Request(`${ORIGIN}${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) }), '1.2.3.4')
  return { status: res.status, body: (await res.json()) as Record<string, any>, cookie: res.headers.get('set-cookie')?.split(';')[0] }
}
const signup = async (email: string) => {
  await browser('POST', '/api/auth/signup', { email, password: PASSWORD })
  return new Users(db).byEmail(email)!.id
}
const login = (email: string) => browser('POST', '/api/auth/login', { email, password: PASSWORD })
const listed = async (id: string) => (await doorman('GET', USERS)).body.users.find((u: any) => u.id === id)

test('sans jeton configuré, ou trop court : 404 partout', async () => {
  for (const doormanToken of [undefined, '', 'court']) {
    const via = createApp({ db, secureCookie: false, doormanToken })
    expect((await doorman('GET', USERS, { via, token: doormanToken ?? null })).status).toBe(404)
    expect((await doorman('POST', `${USERS}/x/approve`, { via })).status).toBe(404)
  }
})

test('jeton absent ou faux : 401, même avec une session d’admin', async () => {
  expect((await doorman('GET', USERS, { token: null })).status).toBe(401)
  expect((await doorman('GET', USERS, { token: `${TOKEN}x` })).status).toBe(401)
  await new Users(db).create('chef@ex.fr', PASSWORD, 'admin', 'active')
  const { cookie } = await login('chef@ex.fr')
  expect((await browser('GET', USERS, undefined, cookie)).status).toBe(401)
})

test('essais limités par IP', async () => {
  for (let i = 0; i < 30; i++) expect((await doorman('GET', USERS, { token: 'faux' })).status).toBe(401)
  expect((await doorman('GET', USERS)).status).toBe(429)
  expect((await doorman('GET', USERS, { ip: '8.8.8.8' })).status).toBe(200)
  clock += 16 * 60_000
  expect((await doorman('GET', USERS)).status).toBe(200)
})

test('liste : les champs du contrat, rien d’autre', async () => {
  const id = await signup('ami@ex.fr')
  const res = await doorman('GET', USERS)
  expect(res.status).toBe(200)
  expect(res.cache).toBe('no-store')
  expect(res.body).toEqual({
    users: [{ id, email: 'ami@ex.fr', role: 'user', status: 'pending', createdAt: clock, approvedAt: null, lastSeenAt: null }],
  })
})

test('accepter permet de se connecter ; rejouer ne change rien', async () => {
  const id = await signup('ami@ex.fr')
  expect((await login('ami@ex.fr')).body.error).toBe('pending')
  const at = (clock += HOUR)
  expect(await doorman('POST', `${USERS}/${id}/approve`)).toMatchObject({ status: 200, body: { ok: true } })
  clock += HOUR
  expect((await doorman('POST', `${USERS}/${id}/approve`)).status).toBe(200)
  expect(await listed(id)).toMatchObject({ status: 'active', approvedAt: at })
  expect((await login('ami@ex.fr')).status).toBe(200)
})

test('refuser ferme les sessions ; rejouer ne change rien', async () => {
  const id = await signup('ami@ex.fr')
  await doorman('POST', `${USERS}/${id}/approve`)
  const { cookie } = await login('ami@ex.fr')
  for (let i = 0; i < 2; i++) expect((await doorman('POST', `${USERS}/${id}/reject`)).status).toBe(200)
  expect((await browser('GET', '/api/auth/me', undefined, cookie)).status).toBe(401)
  expect((await login('ami@ex.fr')).status).toBe(403)
  expect((await listed(id)).status).toBe('rejected')
})

test('désactiver ferme les sessions, réactiver rend l’accès ; rejouer ne change rien', async () => {
  const id = await signup('ami@ex.fr')
  for (const action of ['disable', 'enable']) expect((await doorman('POST', `${USERS}/${id}/${action}`)).body.error).toBe('wrong_status')
  expect((await listed(id)).status).toBe('pending')
  await doorman('POST', `${USERS}/${id}/approve`)
  const { cookie } = await login('ami@ex.fr')
  for (let i = 0; i < 2; i++) expect((await doorman('POST', `${USERS}/${id}/disable`)).status).toBe(200)
  expect((await browser('GET', '/api/auth/me', undefined, cookie)).status).toBe(401)
  expect((await login('ami@ex.fr')).status).toBe(403)
  for (let i = 0; i < 2; i++) expect((await doorman('POST', `${USERS}/${id}/enable`)).status).toBe(200)
  expect((await login('ami@ex.fr')).status).toBe(200)
})

test('mot de passe temporaire : l’ancien ne marche plus, il faut en choisir un autre', async () => {
  const id = await signup('ami@ex.fr')
  await doorman('POST', `${USERS}/${id}/approve`)
  const { cookie } = await login('ami@ex.fr')
  const { status, body, cache } = await doorman('POST', `${USERS}/${id}/reset-password`)
  expect([status, cache]).toEqual([200, 'no-store'])
  expect((await browser('GET', '/api/auth/me', undefined, cookie)).status).toBe(401)
  expect((await login('ami@ex.fr')).status).toBe(401)
  const again = await browser('POST', '/api/auth/login', { email: 'ami@ex.fr', password: body.password })
  expect(again.body.user.mustChangePassword).toBe(true)
})

test('compte admin, inconnu, action ou méthode inconnue', async () => {
  const admin = await new Users(db).create('chef@ex.fr', PASSWORD, 'admin', 'active')
  for (const action of ['reject', 'disable', 'reset-password']) expect((await doorman('POST', `${USERS}/${admin.id}/${action}`)).status).toBe(409)
  expect((await doorman('POST', `${USERS}/inconnu/approve`)).body.error).toBe('unknown_user')
  for (const action of ['delete', 'constructor']) expect((await doorman('POST', `${USERS}/${admin.id}/${action}`)).status).toBe(404)
  expect((await doorman('DELETE', `${USERS}/${admin.id}/approve`)).status).toBe(405)
  expect((await doorman('POST', USERS)).status).toBe(405)
  expect((await doorman('GET', '/api/doorman/v2/users')).status).toBe(404)
})

test('le reste de l’API garde le contrôle d’origine, même avec le jeton', async () => {
  expect((await doorman('POST', '/api/auth/logout')).status).toBe(403)
})

test('dernière connexion : à la connexion, à l’usage, et après la déconnexion', async () => {
  const id = await signup('ami@ex.fr')
  await doorman('POST', `${USERS}/${id}/approve`)
  const { cookie } = await login('ami@ex.fr')
  expect((await listed(id)).lastSeenAt).toBe(clock)
  clock += 2 * HOUR
  await browser('GET', '/api/auth/me', undefined, cookie)
  await browser('POST', '/api/auth/logout', undefined, cookie)
  expect((await listed(id)).lastSeenAt).toBe(clock)
})

test('migration : la colonne reprend les sessions ouvertes, et se rejoue sans effet', async () => {
  const id = await signup('ami@ex.fr')
  const other = await signup('autre@ex.fr')
  db.run('ALTER TABLE users DROP COLUMN last_seen_at')
  for (const [token, seen] of [['a', 10], ['b', 30], ['c', 20]] as const) {
    db.query('INSERT INTO sessions (token_hash, user_id, created_at, last_seen, expires_at) VALUES (?, ?, 1, ?, 99)').run(token, id, seen)
  }
  migrate(db)
  expect((await listed(id)).lastSeenAt).toBe(30)
  expect((await listed(other)).lastSeenAt).toBeNull()
  db.run('DELETE FROM sessions')
  migrate(db)
  expect((await listed(id)).lastSeenAt).toBe(30)
})
