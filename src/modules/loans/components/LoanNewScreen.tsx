import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Screen } from '../../../shared/ui/Screen'
import { createLoan } from '../model/actions'
import { LoanForm, type LoanFormValue } from './LoanForm'
import '../loans.css'

const EMPTY: LoanFormValue = { name: '', credit: '', taux: '', mois: '', firstDate: '', mensualiteInput: '', assurance: '', jour: '' }

type Props = {
  /** Champ ajouté par l'application (le dossier du budget où ranger la mensualité). */
  extra?: ReactNode
  onCreated?: (id: string) => void
}

export function LoanNewScreen({ extra, onCreated }: Props) {
  const navigate = useNavigate()
  const create = ({ name, ...config }: LoanFormValue) => {
    const loan = createLoan(name, config)
    onCreated?.(loan.id)
    navigate(`/credits/${loan.id}`, { replace: true })
  }
  return (
    <Screen title="Nouveau crédit" back="/credits">
      <LoanForm initial={EMPTY} submitLabel="Enregistrer le crédit" extra={extra} onSubmit={create} />
    </Screen>
  )
}
