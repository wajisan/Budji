/** Petits outils HTTP partagés par les routes. */

export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(code)
  }
}

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  })
}

/** Lit un corps JSON borné en taille ; tout écart est une 400 (ou 413). */
export async function readJson(req: Request, maxBytes: number): Promise<Record<string, unknown>> {
  if (!(req.headers.get('content-type') ?? '').toLowerCase().startsWith('application/json')) throw new HttpError(415, 'json_required')
  const declared = Number(req.headers.get('content-length') ?? '0')
  if (declared > maxBytes) throw new HttpError(413, 'too_large')
  const text = await req.text()
  if (text.length > maxBytes) throw new HttpError(413, 'too_large')
  try {
    const value: unknown = JSON.parse(text)
    if (typeof value === 'object' && value !== null && !Array.isArray(value)) return value as Record<string, unknown>
  } catch {
    // corps illisible : traité ci-dessous
  }
  throw new HttpError(400, 'bad_request')
}

export function readCookie(req: Request, name: string): string | undefined {
  for (const part of (req.headers.get('cookie') ?? '').split(';')) {
    const eq = part.indexOf('=')
    if (eq > 0 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim()
  }
  return undefined
}

/**
 * Défense CSRF : une requête qui modifie doit venir de l'app elle-même. Le navigateur pose `Origin` et la page
 * ne peut pas le falsifier. Sans liste explicite (`APP_ORIGIN`), l'origine doit avoir le même hôte que la requête.
 */
export function sameOrigin(req: Request, allowed: readonly string[]): boolean {
  const origin = req.headers.get('origin')
  if (!origin) return false
  if (allowed.length > 0) return allowed.includes(origin)
  try {
    return new URL(origin).host === req.headers.get('host')
  } catch {
    return false
  }
}

/**
 * IP du client. Derrière Traefik, `X-Forwarded-For` se termine par l'adresse vue par le proxy : c'est la seule
 * fiable (le client peut écrire ce qu'il veut avant).
 */
export function clientIp(req: Request, socketIp: string | undefined, trustProxy: boolean): string {
  if (trustProxy) {
    const last = (req.headers.get('x-forwarded-for') ?? '').split(',').map((s) => s.trim()).filter(Boolean).pop()
    if (last) return last
  }
  return socketIp ?? 'unknown'
}
