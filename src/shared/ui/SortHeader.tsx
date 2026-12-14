import type { ReactNode } from 'react'
import type { Sort } from '../lib/sort'

type Props<K extends string> = {
  label: ReactNode
  column: K
  sort: Sort<K>
  onSort: (column: K) => void
  className?: string
}

/** En-tête de colonne triable : un clic trie, un deuxième inverse, un troisième revient à l'ordre d'origine. */
export function SortHeader<K extends string>({ label, column, sort, onSort, className }: Props<K>) {
  const dir = sort?.key === column ? sort.dir : undefined
  return (
    <th scope="col" className={className} aria-sort={dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : undefined}>
      <button type="button" className="sort-btn" onClick={() => onSort(column)}>
        {label}
        <span className="sort-mark" aria-hidden="true">{dir === 'asc' ? '↑' : dir === 'desc' ? '↓' : '↕'}</span>
      </button>
    </th>
  )
}
