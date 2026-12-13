import { describe, expect, it } from 'vitest'
import { businessDaysInMonth } from './businessDays'
import { ensureSeeded, isMonthBlank, paintSpan, strokeOpFor, sweepMonth, workedDays } from './days'
import { isHoliday } from './holidays'
import type { CraDays } from './types'

const MAY_2026 = { year: 2026, month: 4 }
const EMPTY: CraDays = { presence: [], absences: [], seeded: [] }

describe('CRA', () => {
  it('connaît les jours fériés, Pâques comprise', () => {
    expect(isHoliday('2026-05-01')).toBe(true)
    expect(isHoliday('2026-04-06')).toBe(true) // lundi de Pâques 2026
    expect(isHoliday('2026-05-04')).toBe(false)
  })

  it('pré-remplit un mois une seule fois', () => {
    const seeded = ensureSeeded(EMPTY, MAY_2026)
    expect(workedDays(seeded, MAY_2026)).toBe(businessDaysInMonth(MAY_2026).length)
    const emptied = sweepMonth(seeded, MAY_2026)
    expect(isMonthBlank(emptied, MAY_2026)).toBe(true)
    expect(ensureSeeded(emptied, MAY_2026)).toBe(emptied)
  })

  it('un trait de congé retire les jours ouvrés du compteur, en sautant le week-end', () => {
    const seeded = ensureSeeded(EMPTY, MAY_2026)
    const total = workedDays(seeded, MAY_2026)
    // Du vendredi 15 au mardi 19 mai 2026 : 3 jours ouvrés (le lundi 18 n'est pas férié).
    const op = strokeOpFor(seeded, '2026-05-15', 'absence')
    expect(op).toBe('add')
    const painted = paintSpan(seeded, '2026-05-15', '2026-05-19', op, 'absence')
    expect(workedDays(painted, MAY_2026)).toBe(total - 3)
    expect(strokeOpFor(painted, '2026-05-15', 'absence')).toBe('remove')
  })
})
