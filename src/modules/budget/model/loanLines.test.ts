import { describe, expect, it } from 'vitest'
import { monthPayment } from '../../loans'
import { balance, replaceSide, toDraft } from './bills'
import { resolveMonth } from './resolve'
import { readNotebooks } from './storage'
import type { Bill, Notebook } from './types'

const loan = { credit: '1200', taux: '0', mois: '12', firstDate: '2026-03', mensualiteInput: '' }
const line: Bill = { label: '', value: 0, kind: 'expense', period: 'loan', loan: 'auto', category: 'Crédit' }
const car: Notebook = { id: 'car', name: 'Voiture', countMe: true, bills: [line] }

describe('lignes liées à un crédit', () => {
  it('prend l’échéance du mois, et rien avant ou après le prêt', () => {
    expect(monthPayment(loan, { year: 2026, month: 1 })).toBe(0)
    expect(monthPayment(loan, { year: 2026, month: 2 })).toBe(100)
    expect(monthPayment(loan, { year: 2027, month: 1 })).toBe(100)
    expect(monthPayment(loan, { year: 2027, month: 2 })).toBe(0)
  })

  it('compte la mensualité en dépense sous le nom du crédit', () => {
    const [resolved] = resolveMonth([car], { month: 0, daysOf: () => 0, loanOf: () => ({ name: 'Prêt auto', payment: 100 }) })
    expect(balance(resolved.bills)).toBe(-100)
    expect(resolved.bills[0].label).toBe('Prêt auto')
  })

  it('signale un crédit supprimé sans rien compter', () => {
    const [resolved] = resolveMonth([car], { month: 0, daysOf: () => 0, loanOf: () => undefined })
    expect(balance(resolved.bills)).toBe(0)
    expect(resolved.bills[0].label).toBe('Crédit supprimé')
  })

  it('garde le lien à l’enregistrement et à la relecture, même sans libellé', () => {
    expect(replaceSide([line], 'expense', [toDraft(line)])).toEqual([line])
    expect(readNotebooks([car])[0].bills).toEqual([line])
  })
})
