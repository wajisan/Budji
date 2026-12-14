import { describe, expect, it } from 'vitest'
import { automaticTotal, barScale, dayTotals, debitSchedule, nextDebit, todayIn } from './debits'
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

  it('donne le prochain prélèvement du mois, à partir de demain', () => {
    const today = new Date(2026, 5, 15)
    expect(nextDebit(debits, { year: 2026, month: 5 }, today)?.line.bill.label).toBe('Loyer')
    expect(nextDebit(debits, { year: 2026, month: 6 }, today)?.line.bill.label).toBe('Spotify')
    expect(nextDebit(debits, { year: 2026, month: 4 }, today)).toBeUndefined()
    // Le jour même ne compte plus.
    expect(nextDebit(debits, { year: 2026, month: 5 }, new Date(2026, 5, 12))?.line.bill.label).toBe('Loyer')
    expect(nextDebit(debits, { year: 2026, month: 5 }, new Date(2026, 5, 30))).toBeUndefined()
  })

  it('préfère le plus gros prélèvement d’un même jour', () => {
    const same: Notebook = { ...notebook, bills: [{ label: 'Petit', value: -5, day: 20 }, { label: 'Gros', value: -500, day: 20 }, { label: 'Après', value: -900, day: 25 }] }
    const list = debitSchedule(overview([same]).lines, 30)
    expect(nextDebit(list, { year: 2026, month: 5 }, new Date(2026, 5, 15))?.line.bill.label).toBe('Gros')
  })

  it('situe aujourd’hui dans le mois affiché', () => {
    const today = new Date(2026, 5, 15)
    expect(todayIn({ year: 2026, month: 5 }, today)).toBe(15)
    expect(todayIn({ year: 2026, month: 6 }, today)).toBe(0)
    expect(todayIn({ year: 2025, month: 11 }, today)).toBe(Infinity)
  })

  it('totalise les entrées et les sorties de chaque jour', () => {
    const totals = dayTotals(debits, 30)
    expect(totals).toHaveLength(30)
    expect([totals[0].income, totals[0].expense]).toEqual([2000, 0])
    expect([totals[11].income, totals[11].expense]).toEqual([0, 10])
    expect(totals[29].expense).toBe(800)
    expect(totals.reduce((sum, t) => sum + t.expense, 0)).toBe(810)
    expect(barScale(0, 800)).toBe(0)
    expect(barScale(800, 800)).toBe(1)
    expect(barScale(200, 800)).toBe(0.5)
  })
})
