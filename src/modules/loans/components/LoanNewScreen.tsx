import type { ReactNode } from 'react'
import { useNavigate } from 'react-router'
import { Screen } from '../../../shared/ui/Screen'
import { createLoan } from '../model/actions'
import { useCreditsPath } from '../model/useCreditsPath'
import { LoanForm, type LoanFormValue } from './LoanForm'
import '../loans.css'

const EMPTY: LoanFormValue = { name: '', credit: '', taux: '', mois: '', firstDate: '', mensualiteInput: '', assurance: '', jour: '' }

type Props = {
  /** Champ ajouté par l'application (le dossier du budget où ranger la mensualité). */
  extra?: ReactNode
  onCreated?: (id: string) => void
  /** Entité qui porte le crédit. */
  entity?: string
  /** Retour : par défaut, la liste des crédits. */
  back?: string
}

export function LoanNewScreen({ extra, onCreated, entity, back }: Props) {
  const navigate = useNavigate()
  const base = useCreditsPath()
  const create = ({ name, ...config }: LoanFormValue) => {
    const loan = createLoan(name, config, entity)
    onCreated?.(loan.id)
    navigate(`${base}/${loan.id}`, { replace: true, state: back ? { back } : undefined })
  }
  return (
    <Screen title="Nouveau crédit" back={back ?? base}>
      <LoanForm initial={EMPTY} submitLabel="Enregistrer le crédit" extra={extra} onSubmit={create} />
    </Screen>
  )
}
