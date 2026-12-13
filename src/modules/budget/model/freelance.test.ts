import { describe, expect, it } from 'vitest'
import { balance, replaceSide, toDraft } from './bills'
import { assignCalendars } from './freelance'
import { resolveMonth, type MonthSources } from './resolve'
import { readNotebooks } from './storage'
import type { Notebook } from './types'

const notebook: Notebook = {
  id: 'pro', name: 'Pro', countMe: true,
  bills: [{ label: 'Mission', value: 450, period: 'day', category: 'Freelance', calendar: 'main', charges: 25 }],
}

const days = (count: number): MonthSources => ({ month: 0, daysOf: () => count, loanOf: () => undefined })

describe('lignes au TJM', () => {
  it('chiffre le mois : TJM × jours, moins les cotisations', () => {
    const [resolved] = resolveMonth([notebook], days(20))
    expect(balance(resolved.bills)).toBe(6750)
    expect(resolved.bills[0].daily).toEqual({ tjm: 450, days: 20, charges: 25, calendar: 'main' })
    expect(balance(resolveMonth([notebook], days(0))[0].bills)).toBe(0)
  })

  it('garde le TJM à l’enregistrement et à la relecture', () => {
    expect(replaceSide(notebook.bills, 'income', notebook.bills.map(toDraft))).toEqual(notebook.bills)
    expect(readNotebooks([notebook])[0].bills).toEqual(notebook.bills)
  })

  it('donne le calendrier du CRA à la première ligne, un autre aux suivantes', () => {
    const fresh = { label: '', value: 300, period: 'day' as const }
    const [first, second] = assignCalendars([], 'x', [fresh, fresh])
    expect(first.calendar).toBe('main')
    expect(second.calendar).not.toBe('main')
    expect(assignCalendars([notebook], 'x', [fresh])[0].calendar).not.toBe('main')
  })
})
