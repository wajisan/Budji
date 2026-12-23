import { fmtCents } from '../../../shared/lib/format'
import { monthlyInsurance, paymentDay } from '../model/payment'
import { buildSchedule } from '../model/schedule'
import { sumInterests, sumPayments } from '../model/summary'
import { fmtMonthYear } from '../model/yearMonth'
import type { LoanFormValue } from './LoanForm'

/** Ce que donne la saisie en cours, avant d'enregistrer. */
export function LoanPreview({ value }: { value: LoanFormValue }) {
  const rows = buildSchedule(value)
  const insurance = monthlyInsurance(value)
  const day = paymentDay(value)
  if (rows.length === 0) {
    return <aside className="panel" aria-label="Aperçu du crédit"><p className="muted">Remplissez le montant, le taux, la durée et la première mensualité pour voir l'aperçu.</p></aside>
  }
  const insured = insurance * rows.length

  return (
    <aside className="panel" aria-label="Aperçu du crédit">
      <div className="col" style={{ gap: 4 }}>
        <span className="label">Mensualité</span>
        <b className="loan-figure num">{fmtCents(rows[0].total + insurance)} €</b>
        <span className="small">{rows.length} échéances{insurance > 0 ? `, dont ${fmtCents(insurance)} € d'assurance` : ''}</span>
      </div>
      <dl className="loan-sums">
        <div><dt>Coût des intérêts</dt><dd>{fmtCents(sumInterests(rows))} €</dd></div>
        <div><dt>Coût de l'assurance</dt><dd>{fmtCents(insured)} €</dd></div>
        <div><dt>Total remboursé</dt><dd>{fmtCents(sumPayments(rows) + insured)} €</dd></div>
        <div><dt>Dernière échéance</dt><dd>{fmtMonthYear(rows[rows.length - 1].date)}</dd></div>
        {day && <div><dt>Prélevé le</dt><dd>{day} du mois</dd></div>}
      </dl>
    </aside>
  )
}
