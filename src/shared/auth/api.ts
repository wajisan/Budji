/** Appels à l'API du serveur ; toute erreur devient une `ApiError` avec le code renvoyé (ou `network`). */

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly body: Record<string, unknown>
  constructor(status: number, code: string, body: Record<string, unknown> = {}) {
    super(code)
    this.status = status
    this.code = code
    this.body = body
  }
}

export async function api<T = Record<string, unknown>>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(0, 'network')
  }
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok) throw new ApiError(res.status, typeof data.error === 'string' ? data.error : 'server_error', data)
  return data as T
}

/** Message lisible pour un code d'erreur de l'API. */
export function errorText(error: unknown): string {
  if (!(error instanceof ApiError)) return 'Une erreur est survenue.'
  switch (error.code) {
    case 'network':
      return 'Serveur injoignable : vérifiez la connexion.'
    case 'invalid_credentials':
      return 'E-mail ou mot de passe incorrect.'
    case 'pending':
      return 'Votre demande d’inscription attend encore la validation de l’administrateur.'
    case 'disabled':
      return 'Ce compte est désactivé ou la demande a été refusée.'
    case 'too_many_attempts':
      return 'Trop d’essais : réessayez dans un quart d’heure.'
    case 'invalid_email':
      return 'Adresse e-mail invalide.'
    case 'password_too_short':
      return `Le mot de passe doit faire au moins ${error.body.min ?? 12} caractères.`
    case 'password_too_long':
      return 'Mot de passe trop long.'
    case 'unauthenticated':
      return 'Session expirée : reconnectez-vous.'
    default:
      return 'Une erreur est survenue.'
  }
}
