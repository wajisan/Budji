import { describe, expect, it } from 'vitest'
import { balance, replaceSide, sideOf, sideTotal, toBill } from './bills'
import { readNotebooks } from './storage'
import { grandTotal } from './tree'

describe('lignes de budget', () => {
  it('signe le montant selon le côté et garde le côté des montants nuls', () => {
    expect(toBill('income', 'Salaire', '2 000'.replace(' ', ''))).toEqual({ label: 'Salaire', value: 2000 })
    expect(toBill('expense', 'Loyer', '850,5')).toEqual({ label: 'Loyer', value: -850.5 })
    expect(toBill('expense', 'À venir', '')).toEqual({ label: 'À venir', value: 0, kind: 'expense' })
    expect(sideOf({ label: '', value: 0, kind: 'expense' })).toBe('expense')
  })

  it('remplace un côté sans toucher à l’autre et abandonne les lignes vides', () => {
    const bills = [{ label: 'Salaire', value: 2000 }, { label: 'Loyer', value: -800 }]
    const next = replaceSide(bills, 'expense', [{ label: 'Loyer', amount: '900' }, { label: '', amount: '' }])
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
})
