import { Database } from 'bun:sqlite'
import { expect, test } from 'bun:test'
import { checkRedirect, createConnect, createTokenStore } from './connect'

const ORIGINS = ['https://wajiflow.wajitech.fr']
const CALLBACK = 'https://wajiflow.wajitech.fr/api/connectors/app/callback'

test('adresse de retour : origine et chemin autorisés seulement', () => {
  expect(checkRedirect(CALLBACK, ORIGINS)?.href).toBe(CALLBACK)
  expect(checkRedirect('https://evil.example/api/connectors/app/callback', ORIGINS)).toBeNull()
  expect(checkRedirect('https://wajiflow.wajitech.fr/ailleurs', ORIGINS)).toBeNull()
  expect(checkRedirect(`${CALLBACK}?x=1`, ORIGINS)).toBeNull()
})

test('autoriser → code → jeton, une seule fois ; révocation', async () => {
  const store = createTokenStore(new Database(':memory:'), 'tk_')
  let user: string | null = null
  const handle = createConnect({ label: 'App', scope: 'tout lire', currentUser: () => user, issueToken: store.issue, revokeToken: store.revoke }, ORIGINS)
  const base = 'https://app.example'
  const show = () => handle(new Request(`${base}/connect?redirect=${encodeURIComponent(CALLBACK)}&state=s1`))!
  expect(await (await show()).text()).toContain('Connecte-toi')
  user = 'u1'
  const shown = await show()
  expect(await shown.text()).toContain('Autoriser wajiflow ?')
  expect(shown.headers.get('content-security-policy')).toContain("form-action 'self' https://wajiflow.wajitech.fr")

  const post = (decision: string, origin = base) => {
    const body = new FormData()
    body.set('redirect', CALLBACK)
    body.set('state', 's1')
    body.set('decision', decision)
    return handle(new Request(`${base}/connect`, { method: 'POST', body, headers: { origin, host: 'app.example' } }))!
  }
  expect((await post('allow', 'https://evil.example')).status).toBe(403)
  const denied = new URL((await post('deny')).headers.get('location')!)
  expect([denied.searchParams.get('error'), denied.searchParams.get('code')]).toEqual(['denied', null])
  const ok = new URL((await post('allow')).headers.get('location')!)
  expect(ok.origin + ok.pathname).toBe(CALLBACK)
  expect(ok.searchParams.get('state')).toBe('s1')
  const code = ok.searchParams.get('code')!

  const exchange = () => handle(new Request(`${base}/api/mcp/token`, { method: 'POST', body: JSON.stringify({ code }) }))!
  const { token } = (await (await exchange()).json()) as { token: string }
  expect(token.startsWith('tk_')).toBe(true)
  expect(store.verify(token)).toBe('u1')
  expect((await exchange()).status).toBe(400)

  const revoke = await handle(new Request(`${base}/api/mcp/token`, { method: 'DELETE', headers: { authorization: `Bearer ${token}` } }))!
  expect(revoke.status).toBe(200)
  expect(store.verify(token)).toBeNull()
})
