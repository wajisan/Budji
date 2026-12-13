import { fmtCeil, fmtCents, fmtDuration } from '../../../shared/lib/format'
import type { LoanReport } from '../model/useLoanReport'

/** Somme et temps restants ; avec une épargne simulée, l'écart à combler avant de tout rembourser. */
export function LoanSummary({ report }: { report: LoanReport }) {
  const { current, early, savedNow } = report
  if (!current) return null
  const withSavings = early !== null && savedNow !== null
  const amount = withSavings ? Math.max(0, current.restant - savedNow) : report.remainingTotal
  const months = withSavings ? Math.max(0, early.mois - current.mois) : current.restant <= 0 ? 0 : report.remainingMonths

  return (
    <section className="col" style={{ gap: 20 }}>
      <div className="col" style={{ gap: 6 }}>
        <div className="big"><b>{fmtCeil(amount)}</b><span>€</span></div>
        <span className="muted">{withSavings ? 'Écart à combler' : 'Somme restante'} · {fmtDuration(months)}</span>
      </div>
      <div className="col" style={{ gap: 8 }}>
        <div className="progress" role="progressbar" aria-label="Capital remboursé" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(report.repaid * 100)}>
          <span style={{ width: `${report.repaid * 100}%` }} />
        </div>
        <span className="small">{Math.round(report.repaid * 100)} % du capital remboursé</span>
      </div>
      <div className="stats">
        <Stat label="Mensualité" value={`${fmtCents(current.total)} €`} />
        <Stat label="Capital restant dû" value={`${fmtCeil(current.restant + current.capital)} €`} />
        <Stat label="Intérêts restants" value={`${fmtCeil(report.remainingInterests)} €`} />
      </div>
    </section>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <b>{value}</b>
      <span className="small">{label}</span>
    </div>
  )
}
