import { describe, expect, it } from 'vitest'
import { loanEntity } from './entityLoans'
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
    folder('client', [500], { parentId: 'pro' }),
    folder('projet', [-50], { parentId: 'famille', countMe: false }),
    folder('sous-projet', [999], { parentId: 'projet' }),
  ]

  it('ne compte que les dossiers dont toute la chaîne est comptée', () => {
    const data = overview(all)
    expect([data.income, data.expense, data.benefit]).toEqual([3500, 700, 2800])
    expect(data.lines.map((line) => line.folder.id)).toEqual(['famille', 'pro', 'pro', 'client'])
    expect(data.excluded.map((f) => f.id)).toEqual(['projet'])
  })

  it('donne les lignes du dossier, puis un tableau par sous-dossier où les sous-sous-dossiers sont des lignes', () => {
    const [own, pro, projet] = overview(all).tables
    expect(own.rows.map((row) => row.line?.amount)).toEqual([-600])
    expect([pro.folder.id, pro.total]).toEqual(['pro', 3400])
    expect(pro.rows.map((row) => (row.folder ? `dossier ${row.folder.id} ${row.total}` : row.line.amount))).toEqual([3000, -100, 'dossier client 500'])
    expect([projet.folder.id, projet.total]).toEqual(['projet', 949])
  })

  it('ouvre un sous-dossier comme son propre aperçu, même exclu', () => {
    const data = overview(all, 'projet')
    expect([data.income, data.expense, data.benefit]).toEqual([999, 50, 949])
    expect(data.tables.map((t) => t.folder.id)).toEqual(['projet', 'sous-projet'])
  })

  it('compte l’entité ouverte même marquée « Exclu »', () => {
    const data = overview([folder('perso', [-100], { countMe: false }), folder('sport', [-20], { parentId: 'perso' })])
    expect([data.expense, data.benefit]).toEqual([120, -120])
    expect(data.excluded).toEqual([])
  })

  it('réunit les petits tableaux dans « Autres » et ignore les exclus', () => {
    const many = [folder('r', []), ...[50, 40, 5, 3, 2].map((value, i) => folder(`d${i}`, [-value], { parentId: 'r' })), folder('x', [-1000], { parentId: 'r', countMe: false })]
    expect(expenseShares(overview(many).tables).map((s) => [s.name, s.percent])).toEqual([['d0', 50], ['d1', 40], ['d2', 5], ['Autres', 5]])
  })
})

describe('crédits par entité', () => {
  const all = [folder('perso', []), folder('pro', []), folder('voiture', [], { parentId: 'pro' })]
  all[2].bills = [{ label: '', value: 0, kind: 'expense', period: 'loan', loan: 'auto' }]

  it('suit l’entité enregistrée, sinon celle du dossier qui porte la mensualité, sinon la première', () => {
    expect(loanEntity({ id: 'x', entity: 'pro' }, all)).toBe('pro')
    expect(loanEntity({ id: 'auto' }, all)).toBe('pro')
    expect(loanEntity({ id: 'orphelin' }, all)).toBe('perso')
    expect(loanEntity({ id: 'auto', entity: 'supprimée' }, all)).toBe('pro')
  })
})
