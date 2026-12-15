import { describe, expect, it } from 'vitest'
import type { MonthView } from '../../cra'
import { automaticTotal, barScale, dayTotals, debitSchedule, groupDebits, nextDebit, todayIn, upcoming, withCarried, type Debit } from './debits'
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
  // Juin 2026 : le 12 est un vendredi, le 30 un mardi.
  const june: MonthView = { year: 2026, month: 5 }
  const at = (view: MonthView, delta: number): MonthView => ({ year: view.year, month: view.month + delta })
  const linesOf = (bills: Notebook['bills']) => overview([{ ...notebook, bills }]).lines
  const schedulesOf = (bills: Notebook['bills'], view: MonthView) => ({
    previous: debitSchedule(linesOf(bills), at(view, -1)),
    current: debitSchedule(linesOf(bills), view),
    next: debitSchedule(linesOf(bills), at(view, 1)),
  })
  const show = (list: readonly Debit[]) => list.map((d) => [d.line.bill.label, d.date])
  const debits = debitSchedule(overview([notebook]).lines, june)

  it('range par jour, ramené à la fin du mois, et cumule le reste', () => {
    expect(debits.map((d) => [d.line.bill.label, d.date, d.after])).toEqual([
      ['Salaire', '2026-06-01', 2000],
      ['Spotify', '2026-06-12', 1990],
      ['Loyer', '2026-06-30', 1190],
      ['Sorties', undefined, 1090],
    ])
    expect(automaticTotal(debits)).toBe(810)
  })

  it('repousse un jour chômé au premier jour ouvré, même au mois suivant', () => {
    const bills = [{ label: 'Samedi', value: -1, day: 13 }, { label: 'Férié', value: -2, day: 14 }, { label: 'Fin', value: -3, day: 31 }]
    // Le 13 juin 2026 est un samedi ; le 14 juillet, un mardi férié ; le 31 octobre, un samedi suivi d'un week-end puis du lundi 2.
    expect(debitSchedule(linesOf(bills), june).map((d) => [d.date, d.planned])).toEqual([['2026-06-15', 13], ['2026-06-15', 14], ['2026-06-30', undefined]])
    expect(show(debitSchedule(linesOf(bills), at(june, 1)))[1]).toEqual(['Férié', '2026-07-15'])
    const november = { year: 2026, month: 10 }
    expect(show(withCarried(schedulesOf(bills, november), november))[0]).toEqual(['Fin', '2026-11-02'])
    expect(show(upcoming(schedulesOf(bills, november), november, new Date(2026, 10, 1)))[0]).toEqual(['Fin', '2026-11-02'])
  })

  it('ne garde que les prochains : un prélèvement du week-end reste à venir jusqu’au lundi', () => {
    const bills = [{ label: 'Passé', value: -1, day: 12 }, { label: 'Samedi', value: -2, day: 13 }, { label: 'Sans date', value: -3 }, { label: 'TJM', value: 9 }, { label: 'Après', value: -4, day: 20 }]
    const list = (day: number) => show(upcoming(schedulesOf(bills, june), june, new Date(2026, 5, day)))
    expect(list(14)).toEqual([['Samedi', '2026-06-15'], ['Après', '2026-06-22']])
    expect(list(15)).toHaveLength(2)
    expect(list(16)).toEqual([['Après', '2026-06-22']])
  })

  it('déborde sur le mois suivant en fin de mois, se lit en entier pour un mois à venir, vide pour un mois passé', () => {
    const bills = [{ label: 'Début', value: -1, day: 2 }, { label: 'Milieu', value: -2, day: 15 }]
    const schedules = schedulesOf(bills, june)
    expect(show(upcoming(schedules, june, new Date(2026, 5, 29)))).toEqual([['Début', '2026-07-02']])
    expect(upcoming(schedules, june, new Date(2026, 5, 29))[0].after).toBeUndefined()
    expect(show(upcoming(schedules, june, new Date(2026, 4, 20)))).toEqual([['Début', '2026-06-02'], ['Milieu', '2026-06-15']])
    expect(upcoming(schedules, june, new Date(2026, 6, 1))).toEqual([])
  })

  it('réunit les lignes d’un dossier qui passent le même jour', () => {
    const root: Notebook = { id: 'r', name: 'R', countMe: true, bills: [{ label: 'Seule', value: -7, day: 5 }, { label: 'Paie', value: 100, day: 1 }] }
    const child: Notebook = { id: 'c', name: 'Assurances', countMe: true, parentId: 'r', bills: [{ label: 'Auto', value: -10, day: 5 }, { label: 'Libre', value: -1 }, { label: 'Moto', value: -20, day: 5 }, { label: 'Autre', value: -2 }] }
    const groups = groupDebits(debitSchedule(overview([root, child]).lines, june))
    expect(groups.map((g) => [g.debits.map((d) => d.line.bill.label).join('+'), g.amount, g.after])).toEqual([
      ['Paie', 100, 100],
      ['Seule', -7, 93],
      ['Auto+Moto', -30, 63],
      ['Libre', -1, 62],
      ['Autre', -2, 60],
    ])
  })

  it('donne le prochain prélèvement, à partir de demain, le plus gros d’un même jour', () => {
    const bills = [{ label: 'Petit', value: -5, day: 22 }, { label: 'Gros', value: -500, day: 22 }, { label: 'Après', value: -900, day: 25 }]
    const next = (day: number) => nextDebit(upcoming(schedulesOf(bills, june), june, new Date(2026, 5, day)), new Date(2026, 5, day))?.line.bill.label
    expect(next(15)).toBe('Gros')
    // Le jour même ne compte plus.
    expect(next(22)).toBe('Après')
    expect(next(25)).toBeUndefined()
  })

  it('situe aujourd’hui dans le mois affiché', () => {
    const today = new Date(2026, 5, 15)
    expect(todayIn({ year: 2026, month: 5 }, today)).toBe(15)
    expect(todayIn({ year: 2026, month: 6 }, today)).toBe(0)
    expect(todayIn({ year: 2025, month: 11 }, today)).toBe(Infinity)
  })

  it('totalise les entrées et les sorties de chaque jour', () => {
    const totals = dayTotals(debits, june)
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
