/**
 * Espace de stockage actif de l'appareil :
 * - invité : les clés localStorage d'origine (`tables`, `cranr`, `credits`), jamais envoyées au serveur ;
 * - compte : les mêmes données sous `budji:u:<id>:<clé>`, synchronisées.
 * Choisi une fois au chargement : changer d'espace recharge la page (les stores sont des singletons).
 */

export type Role = 'admin' | 'user'
export type Space = { mode: 'guest' } | { mode: 'user'; id: string; email: string; role: Role }

const SPACE_KEY = 'budji:space'
const USER_PREFIX = 'budji:u:'

let cached: Space | null | undefined

function read(): Space | null {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(SPACE_KEY) ?? 'null')
    if (typeof raw !== 'object' || raw === null) return null
    const r = raw as Record<string, unknown>
    if (r.mode === 'guest') return { mode: 'guest' }
    if (r.mode === 'user' && typeof r.id === 'string' && typeof r.email === 'string') {
      return { mode: 'user', id: r.id, email: r.email, role: r.role === 'admin' ? 'admin' : 'user' }
    }
  } catch {
    // illisible : pas encore choisi
  }
  return null
}

/** `null` : rien choisi sur cet appareil (premier lancement) ; l'app est alors en invité en attendant. */
export function currentSpace(): Space | null {
  if (cached === undefined) cached = read()
  return cached
}

export function userSpace(): Extract<Space, { mode: 'user' }> | null {
  const space = currentSpace()
  return space?.mode === 'user' ? space : null
}

export function isGuestSpace(): boolean {
  return userSpace() === null
}

/** Clé localStorage d'un store dans l'espace actif. */
export function spaceKey(key: string): string {
  const user = userSpace()
  return user ? `${USER_PREFIX}${user.id}:${key}` : key
}

/** Met à jour l'espace sans recharger (même utilisateur : e-mail ou rôle changés). */
export function saveSpace(space: Space | null): void {
  cached = space
  try {
    if (space) localStorage.setItem(SPACE_KEY, JSON.stringify(space))
    else localStorage.removeItem(SPACE_KEY)
  } catch {
    // stockage indisponible : l'espace vaut pour cette page seulement
  }
}

/** Change d'espace et recharge l'app sur l'accueil (ou sur `to`). */
export function enterSpace(space: Space | null, to = '/'): void {
  saveSpace(space)
  window.location.assign(to)
}

/** Efface la copie locale d'un compte (déconnexion) ; les données invitées ne sont jamais touchées. */
export function wipeUserData(id: string): void {
  try {
    const prefix = `${USER_PREFIX}${id}:`
    for (const key of Object.keys(localStorage)) if (key.startsWith(prefix)) localStorage.removeItem(key)
  } catch {
    // rien à effacer
  }
}

/** Valeur brute d'une clé de l'espace invité, pour proposer de l'importer dans un compte. */
export function guestRaw(key: string): unknown {
  try {
    const raw = localStorage.getItem(key)
    return raw === null ? null : JSON.parse(raw)
  } catch {
    return null
  }
}
