import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

/** Défaut si aucun `.env` / variable `PORT` : doit rester aligné avec `.env.example`. */
const FALLBACK_PORT = 9012

function resolvePort(env: Record<string, string>): number {
  const n = Number.parseInt(env.PORT ?? '', 10)
  return Number.isFinite(n) && n > 0 ? n : FALLBACK_PORT
}

export default defineConfig(({ mode }) => {
  const port = resolvePort(loadEnv(mode, process.cwd(), ''))
  return {
    plugins: [react()],
    server: { port, host: true },
    preview: { port, host: true },
  }
})
