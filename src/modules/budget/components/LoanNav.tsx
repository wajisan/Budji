import { NavLink } from 'react-router'
import { LoanIcon } from '../../../shared/ui/Icons'
import { folderTrail } from '../model/tree'
import { useEntityId, useEntityLoans, useEntityStored } from '../model/useEntity'

/** Crédits de l'entité dans la barre latérale, avec le chemin du dossier qui porte leur mensualité ; rien s'il n'y en a pas. */
export function LoanNav() {
  const entity = useEntityId()
  const loans = useEntityLoans()
  const stored = useEntityStored()
  if (loans.length === 0) return null
  return (
    <nav className="side-views" aria-label="Crédits">
      <span className="side-label">Crédits</span>
      {loans.map((loan) => {
        const holder = stored.find((n) => n.bills.some((bill) => bill.period === 'loan' && bill.loan === loan.id))
        return (
          <NavLink key={loan.id} to={`/e/${entity}/credits/${loan.id}`} className="side-loan">
            <LoanIcon size={20} />
            <span className="stack">
              <span className="t">{loan.name}</span>
              {holder && <span className="small">{folderTrail(stored, holder.id)}</span>}
            </span>
          </NavLink>
        )
      })}
    </nav>
  )
}
