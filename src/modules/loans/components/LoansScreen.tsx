import { Link, useNavigate } from 'react-router'
import { fmtAmount } from '../../../shared/lib/format'
import { useDesktop } from '../../../shared/lib/useMediaQuery'
import { PlusIcon } from '../../../shared/ui/Icons'
import { Screen } from '../../../shared/ui/Screen'
import { loansStore } from '../model/storage'
import '../loans.css'

export function LoansScreen() {
  const loans = loansStore.use()
  const navigate = useNavigate()
  const desktop = useDesktop()
  return (
    <Screen title="Crédits" back={desktop ? undefined : '/budget'}>
      {loans.length === 0 ? (
        <div className="empty">
          <p className="muted">Aucun crédit pour le moment.</p>
          <Link to="/credits/nouveau" className="link-btn">Ajouter un crédit</Link>
        </div>
      ) : (
        <div className="rows">
          {loans.map((loan) => (
            <Link key={loan.id} to={`/credits/${loan.id}`} className="row">
              <span className="stack">
                <span className="t">{loan.name}</span>
                <span className="small">{loan.credit ? `${fmtAmount(Number(loan.credit))} €` : '—'} · {loan.mois || '—'} mois</span>
              </span>
              <span className="v">{loan.taux ? `${loan.taux} %` : ''}</span>
            </Link>
          ))}
        </div>
      )}
      <button type="button" className="fab" aria-label="Ajouter un crédit" onClick={() => navigate('/credits/nouveau')}>
        <PlusIcon size={28} />
      </button>
    </Screen>
  )
}
