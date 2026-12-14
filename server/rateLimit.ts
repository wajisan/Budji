import type { Database } from 'bun:sqlite'

/** Limitation de débit simple : on compte les essais d'une portée (`ip:…`, `email:…`) dans une fenêtre glissante. */
export class RateLimiter {
  constructor(private readonly db: Database) {}

  count(scope: string, windowMs: number, now = Date.now()): number {
    return this.db.query<{ n: number }, [string, number]>('SELECT COUNT(*) AS n FROM attempts WHERE scope = ? AND at > ?').get(scope, now - windowMs)!.n
  }

  hit(scope: string, now = Date.now()): void {
    this.db.query('INSERT INTO attempts (scope, at) VALUES (?, ?)').run(scope, now)
  }

  clear(scope: string): void {
    this.db.query('DELETE FROM attempts WHERE scope = ?').run(scope)
  }

  /** Ménage : rien ne sert au-delà de la plus longue fenêtre. */
  prune(olderThanMs: number, now = Date.now()): void {
    this.db.query('DELETE FROM attempts WHERE at < ?').run(now - olderThanMs)
  }
}
