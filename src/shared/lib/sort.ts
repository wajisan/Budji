/** Tri d'un tableau par colonne : croissant, puis décroissant, puis l'ordre d'origine. */

export type Sort<K extends string> = { key: K; dir: 'asc' | 'desc' } | null

/** Clic sur l'en-tête `key`. */
export function nextSort<K extends string>(sort: Sort<K>, key: K): Sort<K> {
  if (sort?.key !== key) return { key, dir: 'asc' }
  return sort.dir === 'asc' ? { key, dir: 'desc' } : null
}

const collator = new Intl.Collator('fr', { numeric: true, sensitivity: 'base' })

/** Tri stable ; une valeur absente va toujours à la fin. Sans tri, l'ordre d'origine. */
export function sortBy<T, K extends string>(items: readonly T[], sort: Sort<K>, value: (item: T, key: K) => string | number | undefined): T[] {
  if (!sort) return [...items]
  const sign = sort.dir === 'asc' ? 1 : -1
  return items
    .map((item, index) => ({ item, index, v: value(item, sort.key) }))
    .sort((a, b) => {
      if (a.v === undefined || b.v === undefined) return a.v === b.v ? a.index - b.index : a.v === undefined ? 1 : -1
      const diff = typeof a.v === 'number' && typeof b.v === 'number' ? a.v - b.v : collator.compare(String(a.v), String(b.v))
      return diff * sign || a.index - b.index
    })
    .map(({ item }) => item)
}
