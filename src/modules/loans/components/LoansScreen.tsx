import { Link, useNavigate } from 'react-router'
import { fmtAmount } from '../../../shared/lib/format'
import { PlusIcon } from '../../../shared/ui/Icons'
import { Screen } from '../../../shared/ui/Screen'
import type { Loan } from '../model/types'
import { useCreditsPath } from '../model/useCreditsPath'
import '../loans.css'

/** Crédits de l'entité ouverte : l'application les filtre. */
export function LoansScreen({ loans }: { loans: readonly Loan[] }) {
  const navigate = useNavigate()
  const base = useCreditsPath()
  return (
    <Screen title="Crédits">
      {loans.length === 0 ? (
        <div className="empty">
          <p className="muted">Aucun crédit pour le moment.</p>
          <Link to={`${base}/nouveau`} className="link-btn">Ajouter un crédit</Link>
        </div>
      ) : (
        <div className="rows">
          {loans.map((loan) => (
            <Link key={loan.id} to={`${base}/${loan.id}`} className="row">
              <span className="stack">
                <span className="t">{loan.name}</span>
                <span className="small">{loan.credit ? `${fmtAmount(Number(loan.credit))} €` : '—'} · {loan.mois || '—'} mois</span>
              </span>
              <span className="v">{loan.taux ? `${loan.taux.replace('.', ',')} %` : ''}</span>
            </Link>
          ))}
        </div>
      )}
      <button type="button" className="fab" aria-label="Ajouter un crédit" onClick={() => navigate(`${base}/nouveau`)}>
        <PlusIcon size={28} />
      </button>
    </Screen>
  )
}
