import { describe, expect, it } from 'vitest'
import { balance, replaceSide, toDraft } from './bills'
import { automaticTotal, debitSchedule, nextDebit } from './debits'
import { overview } from './overview'
import { resolveMonth } from './resolve'
import { readNotebooks } from './storage'
import type { Bill, Notebook } from './types'

const resolve = (bills: Bill[], month: number) =>
  resolveMonth([{ id: 'a', name: 'A', countMe: true, bills }], { month, daysOf: () => 0, loanOf: () => undefined })[0]

describe('échéances trimestrielles et annuelles', () => {
  const insurance: Bill = { label: 'Assurance', value: -600, period: 'year', due: 3 }
  const water: Bill = { label: 'Eau', value: -90, period: 'quarter', due: 2 }

  it('compte le montant entier le mois de l’échéance, rien les autres', () => {
    expect(balance(resolve([insurance], 2).bills)).toBe(-600)
    expect(balance(resolve([insurance], 3).bills)).toBe(0)
    expect([1, 4, 7, 10].map((m) => balance(resolve([water], m).bills))).toEqual([-90, -90, -90, -90])
    expect(balance(resolve([water], 2).bills)).toBe(0)
  })

  it('répartit sur chaque mois sans mois d’échéance', () => {
    expect(balance([{ label: 'Eau', value: -90, period: 'quarter' }])).toBe(-30)
  })

  it('garde jour et échéance à l’enregistrement et à la relecture', () => {
    const bills: Bill[] = [{ ...insurance, day: 5 }]
    expect(replaceSide(bills, 'expense', bills.map(toDraft))).toEqual(bills)
    expect(readNotebooks([{ id: 'a', name: 'A', bills }])[0].bills).toEqual(bills)
  })
})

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
  const debits = debitSchedule(overview([notebook]), 30)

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
