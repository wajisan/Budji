import { entityLoans, notebooksStore, removeLoanLines, useEntityId } from '../modules/budget'
import { LoanDetailScreen, LoansScreen, loansStore } from '../modules/loans'

/** Crédits de l'entité ouverte. */
export function LoansPage() {
  const entity = useEntityId()
  return <LoansScreen loans={entityLoans(loansStore.use(), notebooksStore.use(), entity)} />
}

/** Détail d'un crédit ; le supprimer retire aussi sa mensualité des dossiers. */
export function LoanDetailPage() {
  return <LoanDetailScreen onRemoved={removeLoanLines} />
}
