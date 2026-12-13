import { useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router'
import { useConfirm } from '../../../shared/ui/ConfirmDialog'
import { PencilIcon, TrashIcon } from '../../../shared/ui/Icons'
import { Screen } from '../../../shared/ui/Screen'
import { Sheet } from '../../../shared/ui/Sheet'
import { removeLoan, updateLoan } from '../model/actions'
import { useLoan } from '../model/storage'
import { useCreditsPath } from '../model/useCreditsPath'
import type { Loan } from '../model/types'
import { useLoanReport } from '../model/useLoanReport'
import { LoanChart } from './LoanChart'
import { LoanForm, type LoanFormValue } from './LoanForm'
import { LoanSummary } from './LoanSummary'
import { LumpSumSection } from './LumpSumSection'
import { SavingsSection } from './SavingsSection'
import { ScheduleSection } from './ScheduleSection'
import '../loans.css'

type Props = {
  /** Après suppression : l'application retire aussi la mensualité des dossiers. */
  onRemoved?: (id: string) => void
}

export function LoanDetailScreen({ onRemoved }: Props) {
  const loan = useLoan(useParams().id)
  // Ouvert depuis l'aperçu d'un dossier : on y revient.
  const back = (useLocation().state as { back?: string } | null)?.back
  const list = useCreditsPath()
  const base = back ?? list
  if (!loan) return <Navigate to={base} replace />
  return <LoanDetail loan={loan} base={base} onRemoved={onRemoved} />
}

function LoanDetail({ loan, base, onRemoved }: { loan: Loan; base: string } & Props) {
  const report = useLoanReport(loan)
  const [editing, setEditing] = useState(false)
  const confirm = useConfirm()
  const navigate = useNavigate()

  const remove = async () => {
    const ok = await confirm({ title: 'Supprimer ce crédit ?', message: `« ${loan.name} » et sa simulation seront effacés.`, confirmLabel: 'Supprimer', danger: true })
    if (!ok) return
    navigate(base, { replace: true })
    removeLoan(loan.id)
    onRemoved?.(loan.id)
  }
  const save = (value: LoanFormValue) => {
    updateLoan(loan.id, value)
    setEditing(false)
  }

  const actions = (
    <>
      <button type="button" className="icon-btn" aria-label="Modifier le crédit" onClick={() => setEditing(true)}><PencilIcon /></button>
      <button type="button" className="icon-btn" aria-label="Supprimer le crédit" onClick={remove}><TrashIcon /></button>
    </>
  )

  return (
    <Screen title={loan.name} back={base} actions={actions}>
      {report.rows.length === 0 ? (
        <p className="notice">Paramètres incomplets : modifiez le crédit pour calculer son échéancier.</p>
      ) : (
        <div className="loan">
          <LoanSummary loan={loan} report={report} />
          <LoanChart report={report} />
          <ScheduleSection loan={loan} report={report} />
          <LumpSumSection loan={loan} report={report} />
          <SavingsSection loan={loan} report={report} />
        </div>
      )}
      {editing && (
        <Sheet title="Modifier le crédit" onClose={() => setEditing(false)}>
          <LoanForm initial={toFormValue(loan)} submitLabel="Enregistrer" onSubmit={save} />
        </Sheet>
      )}
    </Screen>
  )
}

const toFormValue = ({ name, credit, taux, mois, firstDate, mensualiteInput, assurance = '', jour = '' }: Loan): LoanFormValue => ({
  name,
  credit,
  taux,
  mois,
  firstDate,
  mensualiteInput,
  assurance,
  jour,
})
