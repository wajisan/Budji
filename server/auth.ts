import type { Database } from 'bun:sqlite'
import { HttpError } from './http'

export type Role = 'admin' | 'user'
export type Status = 'pending' | 'active' | 'rejected' | 'disabled'

export type User = {
  id: string
  email: string
  role: Role
  status: Status
  mustChangePassword: boolean
  createdAt: number
  approvedAt: number | null
  /** Dernière activité connue ; survit à la déconnexion. */
  lastSeenAt: number | null
}

type UserRow = {
  id: string
  email: string
  password_hash: string
  role: Role
  status: Status
  must_change_password: number
  created_at: number
  approved_at: number | null
  last_seen_at: number | null
}

export const SESSION_TTL = 30 * 24 * 3600 * 1000
/** On ne réécrit `last_seen` qu'une fois par heure au plus : pas une écriture par requête. */
const TOUCH_EVERY = 3600 * 1000
export const PASSWORD_MIN = 12
export const PASSWORD_MAX = 256

export function toUser(row: UserRow): User {
  return {
    id: row.id,
    email: row.email,
    role: row.role,
    status: row.status,
    mustChangePassword: row.must_change_password === 1,
    createdAt: row.created_at,
    approvedAt: row.approved_at,
    lastSeenAt: row.last_seen_at,
  }
}

export function normalizeEmail(value: unknown): string {
  if (typeof value !== 'string') throw new HttpError(400, 'invalid_email')
  const email = value.trim().toLowerCase()
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'invalid_email')
  return email
}

/** NIST 800-63B : une longueur minimale, aucune règle de composition. */
export function checkPassword(value: unknown): string {
  if (typeof value !== 'string') throw new HttpError(400, 'invalid_password')
  if ([...value].length < PASSWORD_MIN) throw new HttpError(400, 'password_too_short', { min: PASSWORD_MIN })
  if (value.length > PASSWORD_MAX) throw new HttpError(400, 'password_too_long', { max: PASSWORD_MAX })
  return value
}

export function hashPassword(password: string): Promise<string> {
  return Bun.password.hash(password, { algorithm: 'argon2id' })
}

export function randomToken(bytes = 32): string {
  return Buffer.from(crypto.getRandomValues(new Uint8Array(bytes))).toString('base64url')
}

export function sha256(value: string): string {
  return new Bun.CryptoHasher('sha256').update(value).digest('hex')
}

/** Mot de passe temporaire lisible (sans 0/O, 1/l/I), 20 caractères, ~100 bits. */
export function temporaryPassword(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.getRandomValues(new Uint8Array(20))
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('')
}

export class Users {
  /** Hash d'un mot de passe jetable : on vérifie contre lui quand l'e-mail est inconnu, pour un temps de réponse égal. */
  private dummyHash: Promise<string> | undefined

  constructor(private readonly db: Database) {}

  byEmail(email: string): UserRow | null {
    return this.db.query<UserRow, [string]>('SELECT * FROM users WHERE email = ?').get(email)
  }

  byId(id: string): UserRow | null {
    return this.db.query<UserRow, [string]>('SELECT * FROM users WHERE id = ?').get(id)
  }

  list(): User[] {
    return this.db
      .query<UserRow, []>("SELECT * FROM users ORDER BY CASE status WHEN 'pending' THEN 0 ELSE 1 END, created_at DESC")
      .all()
      .map(toUser)
  }

  pendingCount(): number {
    return this.db.query<{ n: number }, []>("SELECT COUNT(*) AS n FROM users WHERE status = 'pending'").get()!.n
  }

  async create(email: string, password: string, role: Role, status: Status, now = Date.now()): Promise<User> {
    const id = crypto.randomUUID()
    this.db
      .query('INSERT INTO users (id, email, password_hash, role, status, created_at, approved_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, email, await hashPassword(password), role, status, now, status === 'active' ? now : null)
    return toUser(this.byId(id)!)
  }

  /** Vérifie le mot de passe ; `null` si l'e-mail est inconnu ou le mot de passe faux (temps constant). */
  async verify(email: string, password: string): Promise<UserRow | null> {
    const row = this.byEmail(email)
    if (!row) {
      this.dummyHash ??= hashPassword(randomToken())
      await Bun.password.verify(password, await this.dummyHash)
      return null
    }
    return (await Bun.password.verify(password, row.password_hash)) ? row : null
  }

  async setPassword(id: string, password: string, mustChange: boolean): Promise<void> {
    this.db.query('UPDATE users SET password_hash = ?, must_change_password = ? WHERE id = ?').run(await hashPassword(password), mustChange ? 1 : 0, id)
  }

  setStatus(id: string, status: Status, now = Date.now()): void {
    this.db.query('UPDATE users SET status = ?, approved_at = CASE WHEN ? = \'active\' THEN COALESCE(approved_at, ?) ELSE approved_at END WHERE id = ?').run(status, status, now, id)
  }

  setRole(id: string, role: Role): void {
    this.db.query('UPDATE users SET role = ? WHERE id = ?').run(role, id)
  }

  delete(id: string): void {
    this.db.query('DELETE FROM users WHERE id = ?').run(id)
  }
}

export type SessionInfo = { id: string; createdAt: number; lastSeen: number; userAgent: string; current: boolean }

export class Sessions {
  constructor(private readonly db: Database) {}

  /** Crée une session ; renvoie le jeton en clair, qui ne part que dans le cookie. */
  create(userId: string, userAgent: string, now = Date.now()): string {
    const token = randomToken()
    this.db
      .query('INSERT INTO sessions (token_hash, user_id, created_at, last_seen, expires_at, user_agent) VALUES (?, ?, ?, ?, ?, ?)')
      .run(sha256(token), userId, now, now, now + SESSION_TTL, userAgent.slice(0, 300))
    this.seen(userId, now)
    return token
  }

  private seen(userId: string, now: number): void {
    this.db.query('UPDATE users SET last_seen_at = ? WHERE id = ?').run(now, userId)
  }

  /** Session valide → son utilisateur (prolonge la session à l'usage). */
  resolve(token: string | undefined, now = Date.now()): { user: User; tokenHash: string } | null {
    if (!token || token.length > 100) return null
    const tokenHash = sha256(token)
    const row = this.db
      .query<UserRow & { last_seen: number; expires_at: number }, [string]>(
        'SELECT u.*, s.last_seen, s.expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?',
      )
      .get(tokenHash)
    if (!row) return null
    if (row.expires_at <= now || row.status !== 'active') {
      this.revoke(tokenHash)
      return null
    }
    if (now - row.last_seen > TOUCH_EVERY) {
      this.db.query('UPDATE sessions SET last_seen = ?, expires_at = ? WHERE token_hash = ?').run(now, now + SESSION_TTL, tokenHash)
      this.seen(row.id, now)
    }
    return { user: toUser(row), tokenHash }
  }

  list(userId: string, currentHash: string): SessionInfo[] {
    return this.db
      .query<{ token_hash: string; created_at: number; last_seen: number; user_agent: string }, [string]>(
        'SELECT token_hash, created_at, last_seen, user_agent FROM sessions WHERE user_id = ? ORDER BY last_seen DESC',
      )
      .all(userId)
      .map((s) => ({
        // Identifiant public d'une session : un hash du hash, pour ne jamais renvoyer ce qui est en base.
        id: sha256(s.token_hash).slice(0, 16),
        createdAt: s.created_at,
        lastSeen: s.last_seen,
        userAgent: s.user_agent,
        current: s.token_hash === currentHash,
      }))
  }

  revokeById(userId: string, publicId: string): boolean {
    for (const s of this.db.query<{ token_hash: string }, [string]>('SELECT token_hash FROM sessions WHERE user_id = ?').all(userId)) {
      if (sha256(s.token_hash).slice(0, 16) === publicId) {
        this.revoke(s.token_hash)
        return true
      }
    }
    return false
  }

  revoke(tokenHash: string): void {
    this.db.query('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash)
  }

  /** Toutes les sessions d'un utilisateur, sauf éventuellement celle en cours. */
  revokeAll(userId: string, exceptHash?: string): void {
    this.db.query('DELETE FROM sessions WHERE user_id = ? AND token_hash != ?').run(userId, exceptHash ?? '')
  }

  prune(now = Date.now()): void {
    this.db.query('DELETE FROM sessions WHERE expires_at <= ?').run(now)
  }
}
