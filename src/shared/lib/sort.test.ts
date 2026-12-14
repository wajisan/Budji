import { describe, expect, it } from 'vitest'
import { nextSort, sortBy } from './sort'

describe('tri par colonne', () => {
  it('passe de croissant à décroissant puis à neutre', () => {
    const a = nextSort(null, 'nom')
    expect(a).toEqual({ key: 'nom', dir: 'asc' })
    expect(nextSort(a, 'nom')).toEqual({ key: 'nom', dir: 'desc' })
    expect(nextSort(nextSort(a, 'nom'), 'nom')).toBeNull()
    expect(nextSort(a, 'jour')).toEqual({ key: 'jour', dir: 'asc' })
  })

  it('trie, garde les absents à la fin', () => {
    const rows = [{ n: 'b', d: 3 }, { n: 'É', d: undefined }, { n: 'a', d: 1 }]
    expect(sortBy(rows, { key: 'n', dir: 'asc' }, (r, k) => r[k as 'n']).map((r) => r.n)).toEqual(['a', 'b', 'É'])
    expect(sortBy(rows, { key: 'd', dir: 'desc' }, (r, k) => r[k as 'd']).map((r) => r.n)).toEqual(['b', 'a', 'É'])
    expect(sortBy(rows, null, () => 0)).toEqual(rows)
  })
})
