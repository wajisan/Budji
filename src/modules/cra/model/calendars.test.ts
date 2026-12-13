import { describe, expect, it } from 'vitest'
import { businessDaysInMonth } from './businessDays'
import { MAIN_CALENDAR, monthWorkedDays, pickCalendar, putCalendar } from './calendars'
import { readCraDays } from './storage'

const MAY_2026 = { year: 2026, month: 4 }
const days = { presence: ['2026-05-04'], absences: [], seeded: ['2026-05'] }

describe('calendriers multiples', () => {
  it('relit le format historique et garde les autres calendriers à côté', () => {
    const state = readCraDays(days)
    expect(state).toEqual(days)
    const next = putCalendar(state, 'b', { ...days, presence: [] })
    expect(pickCalendar(next, MAIN_CALENDAR)).toEqual(days)
    expect(pickCalendar(next, 'b').presence).toEqual([])
    expect(putCalendar(next, MAIN_CALENDAR, days).others).toEqual(next.others)
    expect(readCraDays(next)).toEqual(next)
  })

  it('compte tous les jours ouvrés d’un mois jamais ouvert', () => {
    expect(monthWorkedDays(readCraDays(null), 'neuf', MAY_2026)).toBe(businessDaysInMonth(MAY_2026).length)
    expect(monthWorkedDays(readCraDays(days), MAIN_CALENDAR, MAY_2026)).toBe(1)
  })
})
