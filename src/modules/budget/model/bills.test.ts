import { describe, expect, it } from 'vitest'
import { isDayValid } from '../../../shared/lib/day'
import { balance, fromDraft, sideOf, sideTotal, toBill, toDraft } from './bills'
import { readNotebooks } from './storage'
import { grandTotal } from './tree'

describe('lignes de budget', () => {
  it('signe le montant selon le côté et garde le côté des montants nuls', () => {
    expect(toBill('income', 'Salaire', '2 000'.replace(' ', ''))).toEqual({ label: 'Salaire', value: 2000 })
    expect(toBill('expense', 'Loyer', '850,5')).toEqual({ label: 'Loyer', value: -850.5 })
    expect(toBill('expense', 'À venir', '')).toEqual({ label: 'À venir', value: 0, kind: 'expense' })
    expect(sideOf({ label: '', value: 0, kind: 'expense' })).toBe('expense')
  })

  it('mêle revenus et dépenses dans l’ordre saisi ', () => {
    const bills = [{ label: 'Salaire', value: 2000 }, { label: 'Loyer', value: -800 }]
    const drafts = bills.map(toDraft)
    drafts[1].amount = '900'
    const next = drafts.map(fromDraft)
    expect(next).toEqual([{ label: 'Salaire', value: 2000 }, { label: 'Loyer', value: -900 }])
    expect(balance(next)).toBe(1100)
    expect(sideTotal(next, 'expense')).toBe(900)
  })

  it('ne totalise que les carnets comptés', () => {
    const notebooks = [
      { id: 'a', name: 'A', countMe: true, bills: [{ label: '', value: 10.1 }, { label: '', value: 0.2 }] },
      { id: 'b', name: 'B', countMe: false, bills: [{ label: '', value: 100 }] },
    ]
    expect(grandTotal(notebooks)).toBe(10.3)
  })

  it('relit le format historique de Budji (sans id) et retombe sur les carnets d’exemple sinon', () => {
    const [notebook] = readNotebooks([{ name: 'Fixe', countMe: true, bills: [{ label: 'X', value: '12' }] }])
    expect(notebook.name).toBe('Fixe')
    expect(notebook.id).toBeTruthy()
    expect(notebook.bills).toEqual([{ label: 'X', value: 12 }])
    expect(readNotebooks(null).length).toBeGreaterThan(0)
  })

  it('tire le signe de la sorte, pas de la saisie', () => {
    expect(fromDraft({ type: 'expense', label: '', amount: '-50,5' }).value).toBe(-50.5)
    expect(fromDraft({ type: 'income', label: '', amount: '-8' }).value).toBe(8)
    expect(['', '1', '31'].every(isDayValid)).toBe(true)
    expect(['0', '32', '1,5', 'x'].some(isDayValid)).toBe(false)
  })

  it('relit les anciennes lignes trimestrielles et annuelles en montant mensuel', () => {
    const [notebook] = readNotebooks([{ id: 'a', name: 'A', countMe: true, bills: [
      { label: 'Assurance', value: -840, period: 'year', due: 3 },
      { label: 'Eau', value: -90, period: 'quarter' },
    ] }])
    expect(notebook.bills).toEqual([{ label: 'Assurance', value: -70 }, { label: 'Eau', value: -30 }])
  })

  it('garde la couleur d’une entité', () => {
    expect(readNotebooks([{ id: 'a', name: 'A', countMe: true, bills: [], color: 'vert' }])[0].color).toBe('vert')
    expect(readNotebooks([{ id: 'a', name: 'A', countMe: true, bills: [], color: '#f00' }])[0]).not.toHaveProperty('color')
  })
})
