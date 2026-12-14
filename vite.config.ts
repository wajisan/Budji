import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/** Défaut si aucun `.env` / variable `PORT` : doit rester aligné avec `.env.example`. */
const FALLBACK_PORT = 9012
/** Port de l'API en dev (`bun run dev:api`) : Vite lui relaie `/api`. */
const FALLBACK_API_PORT = 9013

function resolvePort(env: Record<string, string>): number {
  const n = Number.parseInt(env.PORT ?? '', 10)
  return Number.isFinite(n) && n > 0 ? n : FALLBACK_PORT
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const port = resolvePort(env)
  const apiPort = Number.parseInt(env.API_PORT ?? '', 10) || FALLBACK_API_PORT
  return {
    plugins: [react()],
    // `changeOrigin` reste faux : l'API compare l'en-tête Origin à l'hôte de la requête (défense CSRF).
    server: { port, host: true, proxy: { '/api': { target: `http://localhost:${apiPort}` } } },
    preview: { port, host: true },
  }
})
