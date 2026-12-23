import { fmtCeil, fmtCents, fmtDuration } from '../../../shared/lib/format'
import { monthlyInsurance, paymentDay } from '../model/payment'
import type { Loan } from '../model/types'
import type { LoanReport } from '../model/useLoanReport'
import { fmtMonthYear } from '../model/yearMonth'

/** Capital restant dû, avancement et chiffres clés du crédit. */
export function LoanSummary({ loan, report }: { loan: Loan; report: LoanReport }) {
  const { current, rows } = report
  if (!current) return null
  const owed = report.remainingMonths === 0 ? 0 : current.restant + current.capital
  const insurance = monthlyInsurance(loan)
  const day = paymentDay(loan)

  return (
    <section className="col" style={{ gap: 20 }}>
      <div className="col" style={{ gap: 6 }}>
        <span className="label">Capital restant dû</span>
        <div className="big"><b>{fmtCeil(owed)} €</b></div>
      </div>
      <div className="col" style={{ gap: 8 }}>
        <div className="progress" role="progressbar" aria-label="Capital remboursé" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(report.repaid * 100)}>
          <span style={{ width: `${report.repaid * 100}%` }} />
        </div>
        <div className="loan-range small">
          <span>{Math.round(report.repaid * 100)} % remboursé · depuis {fmtMonthYear(rows[0].date)}</span>
          <span>Fin : {fmtMonthYear(rows[rows.length - 1].date)}</span>
        </div>
      </div>
      <div className="loan-cards">
        <Card label="Mensualité" value={`${fmtCents(current.total + insurance)} €`} hint={day ? `prélevée le ${day}` : insurance > 0 ? 'assurance comprise' : 'hors assurance'} />
        <Card label="Taux annuel" value={`${loan.taux.replace('.', ',')} %`} hint="fixe" />
        <Card label="Reste" value={fmtDuration(report.remainingMonths)} hint={`${report.remainingMonths} échéances sur ${rows.length}`} />
        <Card label="Intérêts restants" value={`${fmtCeil(report.remainingInterests)} €`} hint={`${fmtCeil(report.totalInterests)} € au total`} />
      </div>
    </section>
  )
}

function Card({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="loan-card">
      <span className="label">{label}</span>
      <b className="num">{value}</b>
      <span className="small">{hint}</span>
    </div>
  )
}
