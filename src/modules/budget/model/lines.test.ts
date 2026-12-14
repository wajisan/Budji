import { describe, expect, it } from 'vitest'
import { moveLine, putLine, removeLines, reorderLine, setLinesDay } from './lines'
import type { Notebook } from './types'

const folder = (id: string, ...values: number[]): Notebook => ({ id, name: id, countMe: true, bills: values.map((value) => ({ label: `${value}`, value })) })
const values = (all: Notebook[]) => all.map((n) => n.bills.map((b) => b.value))

describe('une ligne à la fois', () => {
  const all = [folder('a', 1, 2, 3), folder('b', 4)]

  it('remplace la ligne à sa place, ou l’ajoute en tête', () => {
    expect(values(putLine(all, { folder: 'a', index: 1 }, { label: '', value: 20 }, 'a'))).toEqual([[1, 20, 3], [4]])
    expect(values(putLine(all, undefined, { label: '', value: 5 }, 'b'))).toEqual([[1, 2, 3], [5, 4]])
  })

  it('déplace dans un autre dossier, en tête', () => {
    expect(values(moveLine(all, { folder: 'a', index: 1 }, 'b'))).toEqual([[1, 3], [2, 4]])
  })

  it('ne change rien sans destination ou vers le même dossier', () => {
    expect(moveLine(all, { folder: 'a', index: 0 }, 'a')).toBe(all)
    expect(moveLine(all, { folder: 'a', index: 0 }, 'absent')).toBe(all)
    expect(moveLine(all, { folder: 'a', index: 9 }, 'b')).toBe(all)
  })

  it('change l’ordre des lignes d’un dossier', () => {
    expect(values(reorderLine(all, { folder: 'a', index: 0 }, 2))).toEqual([[2, 3, 1], [4]])
    expect(values(reorderLine(all, { folder: 'a', index: 2 }, 0))).toEqual([[3, 1, 2], [4]])
    expect(reorderLine(all, { folder: 'a', index: 1 }, 1)).toBe(all)
    expect(reorderLine(all, { folder: 'a', index: 1 }, 5)).toBe(all)
  })
})

describe('plusieurs lignes à la fois', () => {
  const all = [folder('a', 1, 2, 3), folder('b', 4, 5)]

  it('retire les lignes choisies, dans plusieurs dossiers', () => {
    expect(values(removeLines(all, [{ folder: 'a', index: 0 }, { folder: 'a', index: 2 }, { folder: 'b', index: 1 }]))).toEqual([[2], [4]])
  })

  it('donne un jour commun, ou le retire', () => {
    const dated = setLinesDay(all, [{ folder: 'a', index: 1 }, { folder: 'b', index: 0 }], 5)
    expect(dated.map((n) => n.bills.map((b) => b.day))).toEqual([[undefined, 5, undefined], [5, undefined]])
    expect(setLinesDay(dated, [{ folder: 'a', index: 1 }], undefined)[0].bills[1]).not.toHaveProperty('day')
  })
})
