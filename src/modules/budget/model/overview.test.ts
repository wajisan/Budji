import { describe, expect, it } from 'vitest'
import { expenseShares, overview } from './overview'
import type { Notebook } from './types'

const folder = (id: string, values: number[], extra: Partial<Notebook> = {}): Notebook => ({
  id,
  name: id,
  countMe: true,
  bills: values.map((value) => ({ label: `${id} ${value}`, value })),
  ...extra,
})

describe('aperçu du mois', () => {
  const all = [
    folder('famille', [-600]),
    folder('pro', [3000, -100], { parentId: 'famille' }),
    folder('projet', [-50], { countMe: false }),
    folder('sous-projet', [999], { parentId: 'projet' }),
  ]

  it('ne compte que les dossiers dont toute la chaîne est comptée', () => {
    const data = overview(all)
    expect([data.income, data.expense, data.remaining]).toEqual([3000, 700, 2300])
    expect(data.incomeLines.map((line) => line.folder.id)).toEqual(['pro'])
    expect(data.excluded.map((f) => f.id)).toEqual(['projet'])
  })

  it('range les dépenses par dossier, la plus lourde d’abord', () => {
    expect(overview(all).expenseGroups.map((g) => [g.folder.id, g.total])).toEqual([['famille', 600], ['pro', 100]])
  })

  it('réunit les petits dossiers dans « Autres »', () => {
    const groups = overview([50, 40, 5, 3, 2].map((value, i) => folder(`d${i}`, [-value]))).expenseGroups
    expect(expenseShares(groups).map((s) => [s.name, s.percent])).toEqual([['d0', 50], ['d1', 40], ['d2', 5], ['Autres', 5]])
  })
})
