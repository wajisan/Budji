import { useState } from 'react'
import { fmtCents, fmtDuration } from '../../../shared/lib/format'
import { parseAmount } from '../model/parse'
import { lumpSum } from '../model/summary'
import type { Loan } from '../model/types'
import type { LoanReport } from '../model/useLoanReport'
import { fmtMonthYear } from '../model/yearMonth'
import { SavingsSection } from './SavingsSection'

/**
 * Section « Remboursement anticipé » : un remboursement ponctuel aujourd'hui, à mensualité inchangée (rien n'est
 * enregistré), puis la simulation avec l'épargne.
 */
export function LumpSumSection({ loan, report }: { loan: Loan; report: LoanReport }) {
  const [amount, setAmount] = useState('')
  const { current, rows } = report
  const result = lumpSum(rows, current, parseAmount(loan.taux) / 100 / 12, rows[0]?.total ?? 0, parseAmount(amount))

  return (
    <section className="col" style={{ gap: 16 }}>
      <h2>Remboursement anticipé</h2>
      <label className="form-field">
        <span className="label">Montant remboursé aujourd'hui (€)</span>
        <input className="text-in" inputMode="decimal" placeholder="10 000" value={amount} onChange={(e) => setAmount(e.target.value)} />
      </label>
      {result && (
        <div className="loan-cards" aria-live="polite">
          <div className="loan-card">
            <span className="label">Fin du crédit</span>
            <b>{result.end ? fmtMonthYear(result.end) : 'Soldé'}</b>
            <span className="small">{result.monthsSaved > 0 ? `${fmtDuration(result.monthsSaved)} plus tôt` : 'aucun changement'}</span>
          </div>
          <div className="loan-card">
            <span className="label">Intérêts économisés</span>
            <b className="num">{fmtCents(Math.max(0, result.interestSaved))} €</b>
            <span className="small">mensualité inchangée</span>
          </div>
        </div>
      )}
      <SavingsSection loan={loan} report={report} />
    </section>
  )
}
