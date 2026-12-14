import { Link } from 'react-router'
import { useAuth, type AuthState } from '../../shared/auth/session'
import { useSyncStatus, type SyncStatus } from '../../shared/sync/engine'
import { UserIcon } from '../../shared/ui/Icons'
import './account.css'

/** État du compte en quelques mots : invité, synchronisé, hors ligne… */
export function statusText(auth: AuthState, sync: SyncStatus): string {
  if (auth.status === 'guest') return 'Invité · sur cet appareil'
  if (auth.status === 'expired') return 'Session expirée · se reconnecter'
  if (auth.status === 'checking') return 'Connexion…'
  if (auth.status === 'offline' || sync.state === 'offline') return sync.dirty ? 'Hors ligne · modifications en attente' : 'Hors ligne'
  if (sync.state === 'syncing') return 'Synchronisation…'
  if (sync.state === 'error') return 'Erreur de synchronisation'
  return sync.dirty ? 'Modifications en attente' : 'Synchronisé'
}

/** Lien vers le compte : la barre latérale (avec l'e-mail) ou l'en-tête mobile (icône seule). */
export function AccountBadge({ compact = false }: { compact?: boolean }) {
  const auth = useAuth()
  const sync = useSyncStatus()
  const text = statusText(auth, sync)
  const pending = auth.pendingCount ?? 0
  const alert = auth.status === 'expired' || pending > 0
  if (compact) {
    return (
      <Link to="/compte" className="icon-btn account-icon" aria-label={`Compte : ${text}${pending ? `, ${pending} demande(s) en attente` : ''}`}>
        <UserIcon size={22} />
        {alert && <span className="account-dot" aria-hidden="true" />}
      </Link>
    )
  }
  return (
    <Link to="/compte" className="account-badge">
      <UserIcon size={20} />
      <span className="stack">
        <span className="account-name">{auth.user?.email ?? 'Mode invité'}</span>
        <span className="small" data-alert={auth.status === 'expired' || undefined}>{text}</span>
      </span>
      {pending > 0 && <span className="account-count" aria-label={`${pending} demande(s) en attente`}>{pending}</span>}
    </Link>
  )
}
