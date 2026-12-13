import { fmtCents } from '../../../shared/lib/format'
import { Collapse } from '../../../shared/ui/Collapse'
import { updateLoan } from '../model/actions'
import type { Loan, SavingsPlan } from '../model/types'
import type { LoanReport } from '../model/useLoanReport'
import { fmtMonthYear } from '../model/yearMonth'

const FIELDS: { key: keyof SavingsPlan; label: string; type?: 'month' }[] = [
  { key: 'epargnActuelle', label: 'Épargne actuelle (€)' },
  { key: 'epargneMensuelle', label: 'Épargne mensuelle (€)' },
  { key: 'epargneDateDebut', label: 'Début de l’épargne (facultatif)', type: 'month' },
]

/** Simulation : à quel moment l'épargne couvre-t-elle le capital restant dû ? */
export function SavingsSection({ loan, report }: { loan: Loan; report: LoanReport }) {
  const filled = Boolean(loan.epargnActuelle && loan.epargneMensuelle)
  const clear = () => updateLoan(loan.id, { epargnActuelle: '', epargneMensuelle: '', epargneDateDebut: '' })

  return (
    <Collapse title="Simuler un remboursement anticipé">
      {FIELDS.map((field) => (
        <label key={field.key} className="form-field">
          <span className="label">{field.label}</span>
          <input
            className="text-in"
            type={field.type ?? 'text'}
            inputMode={field.type ? undefined : 'decimal'}
            value={loan[field.key] ?? ''}
            onChange={(e) => updateLoan(loan.id, { [field.key]: e.target.value })}
          />
        </label>
      ))}
      {report.early ? (
        <p className="notice">
          Remboursement anticipé possible en <b>{fmtMonthYear(report.early.date)}</b>, soit <b>{fmtCents(report.early.interestSaved)} €</b> d’intérêts économisés.
        </p>
      ) : (
        filled && <p className="notice">L’épargne n’atteint pas le capital restant dû avant la fin du crédit.</p>
      )}
      {filled && (
        <button type="button" className="text-btn" style={{ alignSelf: 'flex-start' }} onClick={clear}>Vider la simulation</button>
      )}
    </Collapse>
  )
}
