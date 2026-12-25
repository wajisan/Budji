import { useCallback, useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { api, errorText } from '../../shared/auth/api'
import { refreshAuth, useAuth } from '../../shared/auth/session'
import { useConfirm } from '../../shared/ui/ConfirmDialog'
import { Screen } from '../../shared/ui/Screen'
import { fmtDate } from './AccountScreen'
import './account.css'

type AdminUser = {
  id: string
  email: string
  role: 'admin' | 'user'
  status: 'pending' | 'active' | 'rejected' | 'disabled'
  createdAt: number
  approvedAt: number | null
  lastSeenAt: number | null
}

const STATUS: Record<AdminUser['status'], string> = { pending: 'En attente', active: 'Actif', rejected: 'Refusé', disabled: 'Désactivé' }

/** Administration (super-admin) : valider les demandes, désactiver un compte, donner un mot de passe temporaire. */
export function AdminScreen() {
  const auth = useAuth()
  const confirm = useConfirm()
  const [users, setUsers] = useState<AdminUser[] | null>(null)
  const [error, setError] = useState('')
  const [secret, setSecret] = useState<{ email: string; password: string } | null>(null)

  const load = useCallback(() => {
    api<{ users: AdminUser[] }>('GET', '/api/admin/users')
      .then((r) => setUsers(r.users))
      .catch((cause) => setError(errorText(cause)))
    void refreshAuth()
  }, [])
  useEffect(load, [load])

  if (auth.status !== 'checking' && auth.user?.role !== 'admin') return <Navigate to="/" replace />

  const act = async (user: AdminUser, action: string) => {
    setError('')
    try {
      if (action === 'delete') {
        if (!(await confirm({ title: `Supprimer ${user.email} ?`, message: 'Le compte et toutes ses données sont effacés. C’est définitif.', confirmLabel: 'Supprimer', danger: true }))) return
        await api('DELETE', `/api/admin/users/${user.id}`)
      } else if (action === 'reset-password') {
        if (!(await confirm({ title: `Mot de passe temporaire pour ${user.email} ?`, message: 'Son mot de passe actuel ne marchera plus et ses appareils seront déconnectés.', confirmLabel: 'Générer' }))) return
        const r = await api<{ password: string }>('POST', `/api/admin/users/${user.id}/reset-password`)
        setSecret({ email: user.email, password: r.password })
      } else {
        await api('POST', `/api/admin/users/${user.id}/${action}`)
      }
    } catch (cause) {
      setError(errorText(cause))
    }
    load()
  }

  const pending = users?.filter((u) => u.status === 'pending') ?? []
  const others = users?.filter((u) => u.status !== 'pending') ?? []

  return (
    <Screen title="Administration" back="/compte">
      {error && <p className="notice" role="alert">{error}</p>}
      {secret && (
        <div className="notice" role="status">
          Mot de passe temporaire de <b>{secret.email}</b>, affiché une seule fois ; à transmettre, il devra le changer à la connexion :
          <p className="secret">{secret.password}</p>
          <button type="button" className="text-btn" onClick={() => setSecret(null)}>Masquer</button>
        </div>
      )}

      <section>
        <h2 className="section-h">Demandes en attente</h2>
        {users && pending.length === 0 && <p className="muted">Aucune demande.</p>}
        <div className="users">
          {pending.map((u) => (
            <div key={u.id} className="user-row">
              <span className="stack">
                <span className="t">{u.email}</span>
                <span className="small">Demandé le {fmtDate(u.createdAt)}</span>
              </span>
              <div className="user-actions">
                <button type="button" className="link-btn" onClick={() => void act(u, 'approve')}>Accepter</button>
                <button type="button" className="link-btn danger" onClick={() => void act(u, 'reject')}>Refuser</button>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section>
        <h2 className="section-h">Comptes</h2>
        <div className="users">
          {others.map((u) => (
            <div key={u.id} className="user-row">
              <span className="stack">
                <span className="t">{u.email}{u.role === 'admin' ? ' · admin' : ''}</span>
                <span className="small">{STATUS[u.status]} · dernière activité {fmtDate(u.lastSeenAt)}</span>
              </span>
              {u.id !== auth.user?.id && (
                <div className="user-actions">
                  {u.status === 'active' ? (
                    <button type="button" className="link-btn" onClick={() => void act(u, 'disable')}>Désactiver</button>
                  ) : (
                    <button type="button" className="link-btn" onClick={() => void act(u, 'enable')}>Activer</button>
                  )}
                  <button type="button" className="link-btn" onClick={() => void act(u, 'reset-password')}>Mot de passe temporaire</button>
                  <button type="button" className="link-btn danger" onClick={() => void act(u, 'delete')}>Supprimer</button>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </Screen>
  )
}
