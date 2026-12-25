import { Database } from 'bun:sqlite'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'

/** Schéma de la base. Chaque migration est idempotente : on la rejoue à chaque démarrage. */
export function migrate(db: Database): void {
  db.run('PRAGMA journal_mode = WAL')
  db.run('PRAGMA foreign_keys = ON')
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',        -- 'admin' | 'user'
    status TEXT NOT NULL DEFAULT 'pending',   -- 'pending' | 'active' | 'rejected' | 'disabled'
    must_change_password INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    approved_at INTEGER
  )`)
  // Seul le SHA-256 du jeton est stocké : une copie de la base ne permet pas d'ouvrir une session.
  db.run(`CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    last_seen INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    user_agent TEXT NOT NULL DEFAULT ''
  )`)
  db.run('CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user_id)')
  // Dernière activité, gardée après la déconnexion ; reprise des sessions ouvertes le jour où la colonne arrive.
  if (!db.query<{ name: string }, []>('PRAGMA table_info(users)').all().some((c) => c.name === 'last_seen_at')) {
    db.transaction(() => {
      db.run('ALTER TABLE users ADD COLUMN last_seen_at INTEGER')
      db.run('UPDATE users SET last_seen_at = (SELECT MAX(last_seen) FROM sessions WHERE user_id = users.id)')
    })()
  }
  // Un seul administrateur, celui de Doorman : les super-admins d'avant deviennent des comptes ordinaires, avec leurs données.
  db.run("UPDATE users SET role = 'user' WHERE role = 'admin'")
  // Un document JSON par store du navigateur ; `rev` croît à chaque écriture (contrôle des conflits).
  db.run(`CREATE TABLE IF NOT EXISTS documents (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    key TEXT NOT NULL,
    data TEXT NOT NULL,
    rev INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    PRIMARY KEY (user_id, key)
  )`)
  // Essais (connexions ratées, inscriptions) pour la limitation de débit.
  db.run('CREATE TABLE IF NOT EXISTS attempts (scope TEXT NOT NULL, at INTEGER NOT NULL)')
  db.run('CREATE INDEX IF NOT EXISTS attempts_scope ON attempts (scope, at)')
}

export function openDb(path: string): Database {
  if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true })
  const db = new Database(path, { create: true, strict: true })
  migrate(db)
  return db
}
