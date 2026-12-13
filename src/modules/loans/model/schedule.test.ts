import { describe, expect, it } from 'vitest'
import { monthPayment } from './payment'
import { buildSchedule, monthlyPayment } from './schedule'
import { currentRow, lumpSum, projectSavings, sumInterests } from './summary'
import { validateLoanConfig } from './validation'

const CONFIG = { credit: '100000', taux: '3', mois: '120', firstDate: '2026-01', mensualiteInput: '' }

describe('échéancier', () => {
  it('calcule la mensualité classique et solde le capital', () => {
    expect(monthlyPayment(100000, 0.03 / 12, 120)).toBe(965.61)
    const rows = buildSchedule(CONFIG)
    expect(rows).toHaveLength(120)
    expect(rows[0].interets).toBe(250)
    expect(rows.at(-1)!.restant).toBe(0)
    expect(Math.round(rows.reduce((s, r) => s + r.capital, 0))).toBe(100000)
  })

  it('taux nul : capital divisé par la durée', () => {
    const rows = buildSchedule({ ...CONFIG, taux: '0', mois: '10' })
    expect(rows.every((r) => r.interets === 0)).toBe(true)
    expect(rows[0].total).toBe(10000)
  })

  it('refuse une configuration invalide avec un message', () => {
    const result = validateLoanConfig({ ...CONFIG, mois: '0' })
    expect(result.ok).toBe(false)
    expect(buildSchedule({ ...CONFIG, firstDate: '' })).toEqual([])
  })

  it('trouve le mois où l’épargne couvre le capital restant dû', () => {
    const rows = buildSchedule(CONFIG)
    const now = new Date(2026, 0, 15)
    expect(currentRow(rows, now)?.mois).toBe(1)
    const projection = projectSavings(rows, { epargnActuelle: '50000', epargneMensuelle: '1000' }, now)!
    const early = projection.early!
    const row = rows[early.mois - 1]
    expect(projection.savings.get(early.mois)).toBeGreaterThanOrEqual(row.restant)
    expect(early.interestSaved).toBe(sumInterests(rows.slice(early.mois)))
  })
})

describe('remboursement ponctuel et assurance', () => {
  const loan = { credit: '1200', taux: '0', mois: '12', firstDate: '2026-01', mensualiteInput: '' }
  const rows = buildSchedule(loan)

  it('avance la fin du crédit à mensualité inchangée', () => {
    const result = lumpSum(rows, rows[2], 0, 100, 400)
    expect([result?.monthsSaved, result?.end?.getMonth()]).toEqual([4, 7])
    expect(lumpSum(rows, rows[2], 0, 100, 5000)).toMatchObject({ monthsSaved: 10, end: undefined })
    expect(lumpSum(rows, rows[2], 0, 100, 0)).toBeNull()
  })

  it('ajoute l’assurance à la mensualité du mois', () => {
    expect(monthPayment({ ...loan, assurance: '12,5' }, { year: 2026, month: 0 })).toBe(112.5)
    expect(monthPayment({ ...loan, assurance: '12,5' }, { year: 2027, month: 0 })).toBe(0)
  })
})
