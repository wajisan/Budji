import { round2 } from '../../../shared/lib/format'
import { parseAmount } from './parse'
import type { LoanConfig, ScheduleRow } from './types'
import { validateLoanConfig } from './validation'
import { yearMonthInstallment } from './yearMonth'

/** Mensualité constante d'un prêt amortissable (taux mensuel `r`, `n` échéances). */
export function monthlyPayment(principal: number, r: number, n: number): number {
  return r > 0 ? round2((principal * r) / (1 - Math.pow(1 + r, -n))) : round2(principal / n)
}

/** Échéancier mois par mois ; vide si la configuration n'est pas valide. */
export function buildSchedule(config: LoanConfig): ScheduleRow[] {
  if (!validateLoanConfig(config).ok) return []
  const principal = parseAmount(config.credit)
  const r = parseAmount(config.taux) / 100 / 12
  const n = Number(config.mois.trim())
  const start = yearMonthInstallment(config.firstDate)!
  const forced = parseAmount(config.mensualiteInput)
  const payment = forced > 0 ? forced : monthlyPayment(principal, r, n)

  const rows: ScheduleRow[] = []
  let remaining = principal
  for (let m = 1; m <= n; m++) {
    const date = new Date(start.getFullYear(), start.getMonth() + m - 1, start.getDate())
    const interest = round2(remaining * r)

    // Dernière échéance (ou mensualité imposée qui solde avant terme) : on règle exactement le reste.
    if (m === n || remaining < payment) {
      const capital = round2(remaining)
      rows.push({ mois: m, date, interets: interest, capital, total: round2(interest + capital), restant: 0 })
      break
    }

    const capital = round2(payment - interest)
    remaining -= capital
    rows.push({ mois: m, date, interets: interest, capital, total: payment, restant: round2(remaining) })
  }
  return rows
}
