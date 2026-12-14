import { isRecord } from '../../../shared/storage/guards'
import type { ItemSpec } from '../../../shared/sync/merge'

const MAIN = 'main'
const OTHER = 'other:'

/** Synchro de la clé `cranr` : chaque calendrier (le principal à la racine, les autres sous `others`) est un élément. */
export const craSyncSpec: ItemSpec = {
  split(doc) {
    if (!isRecord(doc)) return []
    const { others, ...main } = doc
    const items: [string, unknown][] = [[MAIN, main]]
    if (isRecord(others)) for (const [id, days] of Object.entries(others)) items.push([OTHER + id, days])
    return items
  },
  join(items) {
    const main = items.find(([id]) => id === MAIN)?.[1]
    const others = Object.fromEntries(items.filter(([id]) => id.startsWith(OTHER)).map(([id, days]) => [id.slice(OTHER.length), days]))
    return { ...(isRecord(main) ? main : { presence: [], absences: [], seeded: [] }), ...(Object.keys(others).length ? { others } : {}) }
  },
}
