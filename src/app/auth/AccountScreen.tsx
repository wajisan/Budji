import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, errorText } from '../../shared/auth/api'
import { changePassword, logout, useAuth } from '../../shared/auth/session'
import { enterSpace, userSpace, wipeUserData } from '../../shared/storage/space'
import { syncNow, useSyncStatus } from '../../shared/sync/engine'
import { useConfirm } from '../../shared/ui/ConfirmDialog'
import { Screen } from '../../shared/ui/Screen'
import { statusText } from './AccountBadge'
import { ApkPanel } from './ApkPanel'
import './account.css'

const PASSWORD_MIN = 12

export function AccountScreen() {
  const auth = useAuth()
  if (auth.status === 'guest') return <GuestAccount />
  return (
    <Screen title="Compte" back="/">
      <AccountHead />
      {auth.user?.mustChangePassword && <p className="notice" role="alert"><b>Mot de passe temporaire.</b> Choisissez-en un nouveau pour continuer.</p>}
      <PasswordPanel />
      {auth.status !== 'expired' && !auth.user?.mustChangePassword && <DevicesPanel />}
      <ApkPanel />
      <LeavePanel />
    </Screen>
  )
}

function GuestAccount() {
  return (
    <Screen title="Compte" back="/">
      <p className="notice">
        <b>Mode invité.</b> Vos données restent dans ce navigateur : rien n’est envoyé, mais rien n’est sauvegardé ailleurs. Avec un compte, elles sont gardées sur le serveur et suivent vos appareils ; vous pourrez y importer celles de cet appareil.
      </p>
      <div className="auth-choices">
        <Link to="/connexion" className="btn-primary">Se connecter</Link>
        <Link to="/inscription" className="btn-secondary">Demander un compte</Link>
      </div>
      <ApkPanel />
    </Screen>
  )
}

function AccountHead() {
  const auth = useAuth()
  const sync = useSyncStatus()
  const pending = auth.pendingCount ?? 0
  return (
    <section className="panel">
      <div className="stack">
        <h2>{auth.user?.email}</h2>
        <span className="small">{auth.user?.role === 'admin' ? 'Administrateur · ' : ''}{statusText(auth, sync)}</span>
      </div>
      {auth.status === 'expired' ? (
        <Link to="/connexion" className="btn-primary">Se reconnecter</Link>
      ) : (
        <div className="user-actions">
          <button type="button" className="link-btn" onClick={() => void syncNow()} disabled={sync.state === 'syncing'}>Synchroniser maintenant</button>
          {auth.user?.role === 'admin' && (
            <Link to="/admin" className="link-btn">Administration{pending > 0 ? ` · ${pending} demande${pending > 1 ? 's' : ''}` : ''}</Link>
          )}
        </div>
      )}
    </section>
  )
}

function PasswordPanel() {
  const auth = useAuth()
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [confirm, setConfirm] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  if (auth.status === 'expired') return null

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setMessage('')
    try {
      await changePassword(current, next)
      setCurrent('')
      setNext('')
      setConfirm('')
      setMessage('Mot de passe changé. Vos autres appareils sont déconnectés.')
      void syncNow()
    } catch (cause) {
      setMessage(errorText(cause))
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="panel" onSubmit={submit}>
      <h2>Changer le mot de passe</h2>
      <input type="email" autoComplete="username" value={auth.user?.email ?? ''} readOnly hidden />
      <label className="form-field">
        <span className="label">Mot de passe actuel</span>
        <input className="text-in" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} />
      </label>
      <label className="form-field">
        <span className="label">Nouveau ({PASSWORD_MIN} caractères minimum)</span>
        <input className="text-in" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN} value={next} onChange={(e) => setNext(e.target.value)} />
      </label>
      <label className="form-field">
        <span className="label">Confirmer</span>
        <input className="text-in" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
      </label>
      {message && <p className="notice" role="status">{message}</p>}
      <button type="submit" className="btn-primary" disabled={busy || !current || [...next].length < PASSWORD_MIN || next !== confirm}>Changer</button>
    </form>
  )
}

type Device = { id: string; createdAt: number; lastSeen: number; userAgent: string; current: boolean }

function DevicesPanel() {
  const [devices, setDevices] = useState<Device[] | null>(null)
  const [error, setError] = useState('')
  const load = useCallback(() => {
    api<{ sessions: Device[] }>('GET', '/api/account/sessions')
      .then((r) => setDevices(r.sessions))
      .catch((cause) => setError(errorText(cause)))
  }, [])
  useEffect(load, [load])

  const revoke = async (id: string) => {
    await api('DELETE', `/api/account/sessions/${id}`).catch((cause) => setError(errorText(cause)))
    load()
  }

  return (
    <section className="panel">
      <h2>Appareils connectés</h2>
      {error && <p className="notice" role="alert">{error}</p>}
      <div className="users">
        {devices?.map((d) => (
          <div key={d.id} className="user-row">
            <span className="stack">
              <span className="t">{deviceName(d.userAgent)}{d.current ? ' · cet appareil' : ''}</span>
              <span className="small">Vu le {fmtDate(d.lastSeen)} · connecté le {fmtDate(d.createdAt)}</span>
            </span>
            {!d.current && (
              <div className="user-actions">
                <button type="button" className="link-btn" onClick={() => void revoke(d.id)}>Déconnecter</button>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  )
}

function LeavePanel() {
  const auth = useAuth()
  const sync = useSyncStatus()
  const confirm = useConfirm()
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  const onLogout = async () => {
    const ok = await confirm({
      title: 'Se déconnecter ?',
      message: sync.dirty
        ? 'Des modifications ne sont pas encore sur le serveur : elles seront perdues. La copie de ce compte sur cet appareil est effacée.'
        : 'La copie de ce compte sur cet appareil est effacée ; vos données restent sur le serveur.',
      confirmLabel: 'Se déconnecter',
      danger: sync.dirty,
    })
    if (ok) await logout()
  }

  const onDelete = async (event: FormEvent) => {
    event.preventDefault()
    const ok = await confirm({ title: 'Supprimer le compte ?', message: 'Toutes ses données sont effacées du serveur et de cet appareil. C’est définitif.', confirmLabel: 'Supprimer', danger: true })
    if (!ok) return
    try {
      await api('DELETE', '/api/account', { password })
      const user = userSpace()
      if (user) wipeUserData(user.id)
      enterSpace(null)
    } catch (cause) {
      setError(errorText(cause))
    }
  }

  return (
    <section className="panel">
      <h2>Quitter</h2>
      <button type="button" className="link-btn" onClick={() => void onLogout()}>Se déconnecter</button>
      {auth.user?.role !== 'admin' && auth.status === 'ok' && (
        <form className="form" onSubmit={onDelete}>
          <label className="form-field">
            <span className="label">Supprimer le compte : mot de passe</span>
            <input className="text-in" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
          {error && <p className="notice" role="alert">{error}</p>}
          <button type="submit" className="link-btn danger" disabled={!password}>Supprimer mon compte</button>
        </form>
      )}
    </section>
  )
}

export function fmtDate(ms: number | null | undefined): string {
  return ms ? new Date(ms).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' }) : '—'
}

/** « Firefox sur Linux » à partir de l'agent utilisateur : assez pour reconnaître ses appareils. */
export function deviceName(ua: string): string {
  const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Navigateur'
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /Mac OS/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : ''
  return os ? `${browser} sur ${os}` : browser
}

