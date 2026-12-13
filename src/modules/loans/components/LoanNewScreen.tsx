import { useNavigate } from 'react-router'
import { Screen } from '../../../shared/ui/Screen'
import { createLoan } from '../model/actions'
import { LoanForm, type LoanFormValue } from './LoanForm'

const EMPTY: LoanFormValue = { name: '', credit: '', taux: '', mois: '', firstDate: '', mensualiteInput: '' }

export function LoanNewScreen() {
  const navigate = useNavigate()
  const create = ({ name, ...config }: LoanFormValue) => {
    const loan = createLoan(name, config)
    navigate(`/credits/${loan.id}`, { replace: true })
  }
  return (
    <Screen title="Nouveau crédit" back="/credits">
      <LoanForm initial={EMPTY} submitLabel="Enregistrer le crédit" onSubmit={create} />
    </Screen>
  )
}
