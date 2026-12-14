import type { Database } from 'bun:sqlite'

/** Stores du navigateur synchronisés (propre à Budji) : la clé localStorage de chacun. */
export const SYNC_KEYS = ['tables', 'cranr', 'credits'] as const
export type SyncKey = (typeof SYNC_KEYS)[number]

/** Taille maximale d'un document, en caractères JSON. */
export const MAX_DOCUMENT = 1_000_000

export type Doc = { rev: number; data: unknown }

export function isSyncKey(value: string): value is SyncKey {
  return (SYNC_KEYS as readonly string[]).includes(value)
}

export class Documents {
  constructor(private readonly db: Database) {}

  all(userId: string): Partial<Record<SyncKey, Doc>> {
    const out: Partial<Record<SyncKey, Doc>> = {}
    for (const row of this.db.query<{ key: string; data: string; rev: number }, [string]>('SELECT key, data, rev FROM documents WHERE user_id = ?').all(userId)) {
      if (isSyncKey(row.key)) out[row.key] = { rev: row.rev, data: JSON.parse(row.data) }
    }
    return out
  }

  /**
   * Écriture conditionnelle : n'aboutit que si `baseRev` est la révision du serveur (0 = pas encore de document).
   * Sinon le client reçoit la version du serveur, la fusionne et renvoie.
   */
  put(userId: string, key: SyncKey, baseRev: number, data: string, now = Date.now()): { ok: true; rev: number } | { ok: false; doc: Doc } {
    const tx = this.db.transaction(() => {
      const current = this.db.query<{ data: string; rev: number }, [string, string]>('SELECT data, rev FROM documents WHERE user_id = ? AND key = ?').get(userId, key)
      const rev = current?.rev ?? 0
      if (rev !== baseRev) return { ok: false as const, doc: { rev, data: current ? JSON.parse(current.data) : null } }
      this.db
        .query(
          `INSERT INTO documents (user_id, key, data, rev, updated_at) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(user_id, key) DO UPDATE SET data = excluded.data, rev = excluded.rev, updated_at = excluded.updated_at`,
        )
        .run(userId, key, data, rev + 1, now)
      return { ok: true as const, rev: rev + 1 }
    })
    return tx()
  }
}
