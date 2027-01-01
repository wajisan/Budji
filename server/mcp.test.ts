import { beforeEach, expect, test } from 'bun:test'
import { Database } from 'bun:sqlite'
import { Users } from './auth'
import { createApp } from './app'
import { migrate } from './db'
import { monthly } from './mcp'

const ORIGIN = 'http://budji.test'
const CALLBACK = 'https://wajiflow.wajitech.fr/api/connectors/budji/callback'
// Crédit toujours en cours, quel que soit le jour du test.
const FIRST_DATE = `${new Date().getFullYear() - 1}-01`
const PASSWORD = 'correct horse battery'
let db: Database
let app: ReturnType<typeof createApp>

beforeEach(() => {
  db = new Database(':memory:', { strict: true })
  migrate(db)
  app = createApp({ db, secureCookie: false })
})

const fetchApp = (path: string, init: RequestInit = {}) => app.fetch(new Request(`${ORIGIN}${path}`, { ...init, headers: { host: 'budji.test', ...(init.headers as Record<string, string>) } }), '1.2.3.4')

async function connectedToken() {
  await new Users(db).create('waji@example.fr', PASSWORD, 'user', 'active')
  const login = await fetchApp('/api/auth/login', { method: 'POST', body: JSON.stringify({ email: 'waji@example.fr', password: PASSWORD }), headers: { origin: ORIGIN, 'content-type': 'application/json' } })
  const cookie = login.headers.get('set-cookie')!.split(';')[0]!
  const userId = new Users(db).byEmail('waji@example.fr')!.id
  const doc = (key: string, data: unknown) => db.query('INSERT INTO documents (user_id, key, data, rev, updated_at) VALUES (?, ?, ?, 1, 1)').run(userId, key, JSON.stringify(data))
  doc('tables', [
    { id: 'perso', name: 'Perso', countMe: true, bills: [{ label: 'Salaire', value: 3000 }] },
    { id: 'maison', name: 'Maison', countMe: true, parentId: 'perso', bills: [{ label: 'Assurance habitation', value: -32.5, day: 5 }, { label: '', value: 0, kind: 'expense', period: 'loan', loan: 'l1' }] },
  ])
  doc('credits', [{ id: 'l1', name: 'Prêt immo', credit: '150000', taux: '3,5', mois: '240', firstDate: FIRST_DATE, mensualiteInput: '', assurance: '45', entity: 'perso' }])

  expect(await (await fetchApp(`/connect?redirect=${encodeURIComponent(CALLBACK)}&state=s`)).text()).toContain('Connecte-toi à Budji')
  const form = new FormData()
  form.set('redirect', CALLBACK)
  form.set('state', 's')
  form.set('decision', 'allow')
  const allowed = await fetchApp('/connect', { method: 'POST', body: form, headers: { origin: ORIGIN, cookie } })
  expect(allowed.headers.get('content-security-policy')).toBeNull()
  const code = new URL(allowed.headers.get('location')!).searchParams.get('code')!
  const { token } = (await (await fetchApp('/api/mcp/token', { method: 'POST', body: JSON.stringify({ code }) })).json()) as { token: string }
  return { token, userId }
}

const rpc = (token: string, name: string, args: Record<string, unknown> = {}) =>
  fetchApp('/mcp', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }) })
    .then((r) => r.json() as Promise<{ result: { content: { text: string }[]; isError?: boolean } }>)
    .then((r) => r.result.content[0]!.text.replace(/[\u202f\u00a0]/g, ' '))

test('mensualité calculée à taux fixe', () => {
  expect(Math.round(monthly({ id: 'x', name: 'x', credit: '150000', taux: '3,5', mois: '240', firstDate: '', mensualiteInput: '' }) * 100) / 100).toBe(869.94)
})

test('connexion par compte, puis lecture du budget, des crédits et des assurances', async () => {
  const { token, userId } = await connectedToken()
  expect(await rpc(token, 'list_entities')).toBe('Perso : 2 052,56 €/mois (1 sous-dossier(s))')
  const overview = await rpc(token, 'overview')
  expect(overview).toContain('Assurance habitation : -32,50 €/mois, le 5')
  expect(overview).toContain('Prêt immo : -914,94 €/mois (mensualité de crédit, assurance comprise)')
  expect(overview).toContain('▸ Maison : -947,44 €/mois')
  expect(await rpc(token, 'search_lines', { query: 'immo' })).toContain('-914,94 €/mois')
  expect(await rpc(token, 'search_lines', { query: 'ASSURANCE' })).toBe('Perso > Maison : Assurance habitation : -32,50 €/mois, le 5')
  const loans = await rpc(token, 'list_loans')
  expect(loans).toContain('mensualité 869,94 €')
  expect(loans).toContain('assurance 45,00 €/mois (10 800,00 € sur la durée)')

  // Compte désactivé : le jeton ne lit plus rien.
  new Users(db).setStatus(userId, 'disabled')
  expect((await fetchApp('/mcp', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: '{}' })).status).toBe(401)
})

test('TJM et pourcentages chiffrés comme dans l’app', async () => {
  const { token, userId } = await connectedToken()
  const tables = [{ id: 'pro', name: 'Pro', countMe: true, bills: [
    { label: 'Mission', value: 500, period: 'day', id: 'm' },
    { label: 'Cotisations', value: 0, kind: 'expense', share: { of: 'm', percent: 20 } },
  ] }]
  db.query("UPDATE documents SET data = ? WHERE user_id = ? AND key = 'tables'").run(JSON.stringify(tables), userId)
  const overview = await rpc(token, 'overview')
  const days = Number(overview.match(/TJM 500,00 € × (\d+) j/)![1])
  expect(days).toBeGreaterThan(15)
  expect(overview.replace(/ /g, '')).toContain(`Cotisations:-${(days * 100).toFixed(2).replace('.', ',')}€/mois(20%de«Mission»)`)
})
