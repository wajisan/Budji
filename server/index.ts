import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { createApp } from './app'
import { openDb } from './db'
import { clientIp } from './http'

/**
 * Serveur de Budji : l'API (`/api`) et, en production, le front construit (`dist/`).
 * Variables : API_PORT (8080), DATA_DIR (./data), DIST_DIR (./dist, vide en dev), APP_ORIGIN (origines admises,
 * séparées par des virgules), COOKIE_SECURE (« false » en dev http), TRUST_PROXY (« true » derrière Traefik).
 */
const env = process.env
const dataDir = resolve(env.DATA_DIR ?? './data')
mkdirSync(dataDir, { recursive: true })
const db = openDb(`${dataDir}/budji.sqlite`)
const trustProxy = env.TRUST_PROXY === 'true'

const app = createApp({
  db,
  distDir: env.DIST_DIR === '' ? undefined : resolve(env.DIST_DIR ?? './dist'),
  allowedOrigins: (env.APP_ORIGIN ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  secureCookie: env.COOKIE_SECURE !== 'false',
})

const server = Bun.serve({
  port: Number(env.API_PORT ?? 8080),
  hostname: env.HOST ?? '0.0.0.0',
  fetch: (req, srv) => app.fetch(req, clientIp(req, srv.requestIP(req)?.address, trustProxy)),
})

app.prune()
setInterval(() => app.prune(), 3600_000)
console.log(`budji: http://${server.hostname}:${server.port} (données : ${dataDir})`)
