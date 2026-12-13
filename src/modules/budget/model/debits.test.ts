import { describe, expect, it } from 'vitest'
import { automaticTotal, debitSchedule, nextDebit } from './debits'
import { overview } from './overview'
import type { Notebook } from './types'

describe('calendrier des prélèvements', () => {
  const notebook: Notebook = {
    id: 'a',
    name: 'A',
    countMe: true,
    bills: [
      { label: 'Sorties', value: -100 },
      { label: 'Loyer', value: -800, day: 31 },
      { label: 'Salaire', value: 2000 },
      { label: 'Spotify', value: -10, day: 12 },
    ],
  }
  const debits = debitSchedule(overview([notebook]).lines, 30)

  it('range par jour, ramené à la fin du mois, et cumule le reste', () => {
    expect(debits.map((d) => [d.line.bill.label, d.day, d.after])).toEqual([
      ['Salaire', 1, 2000],
      ['Spotify', 12, 1990],
      ['Loyer', 30, 1190],
      ['Sorties', undefined, 1090],
    ])
    expect(automaticTotal(debits)).toBe(810)
  })

  it('donne le prochain prélèvement du mois', () => {
    const today = new Date(2026, 5, 15)
    expect(nextDebit(debits, { year: 2026, month: 5 }, today)?.line.bill.label).toBe('Loyer')
    expect(nextDebit(debits, { year: 2026, month: 6 }, today)?.line.bill.label).toBe('Spotify')
    expect(nextDebit(debits, { year: 2026, month: 4 }, today)).toBeUndefined()
  })
})
