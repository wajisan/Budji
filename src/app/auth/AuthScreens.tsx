import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { errorText } from '../../shared/auth/api'
import { chooseGuest, login, signup, useAuth } from '../../shared/auth/session'
import { useDesktop } from '../../shared/lib/useMediaQuery'
import { Logo } from '../../shared/ui/Logo'
import { Screen } from '../../shared/ui/Screen'
import './account.css'

const PASSWORD_MIN = 12

/** Premier lancement sur cet appareil : se connecter, demander un compte, ou rester en invité. */
export function WelcomeScreen() {
  const desktop = useDesktop()
  return (
    <Screen title="Bienvenue" lead={desktop ? undefined : <Logo />}>
      <div className="auth">
        <div className="auth-hero">
          <h2>Budget, CRA et crédits</h2>
          <p className="muted">
            Avec un compte, vos données sont sauvegardées sur le serveur et suivent vos appareils. En invité, elles restent dans ce navigateur, rien n’est envoyé.
          </p>
        </div>
        <div className="auth-choices">
          <Link to="/connexion" className="btn-primary">Se connecter</Link>
          <Link to="/inscription" className="btn-secondary">Demander un compte</Link>
          <button type="button" className="btn-secondary" onClick={chooseGuest}>Continuer en invité</button>
        </div>
      </div>
    </Screen>
  )
}

export function LoginScreen() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState(auth.user?.email ?? '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const user = await login(email, password)
      // Même compte que la copie locale : pas de rechargement, on revient dans l'app.
      navigate(user.mustChangePassword ? '/compte' : '/', { replace: true })
    } catch (cause) {
      setError(errorText(cause))
      setBusy(false)
    }
  }

  return (
    <Screen title="Connexion" back="/">
      <form className="form" onSubmit={submit}>
        {auth.status === 'expired' && <p className="notice">Votre session a expiré. Vos modifications sont gardées sur cet appareil et repartiront après la connexion.</p>}
        <label className="form-field">
          <span className="label">E-mail</span>
          <input className="text-in" type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="form-field">
          <span className="label">Mot de passe</span>
          <input className="text-in" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="notice" role="alert">{error}</p>}
        <button type="submit" className="btn-primary" disabled={busy || !email || !password}>Se connecter</button>
        <div className="auth-links">
          <Link to="/inscription">Demander un compte</Link>
        </div>
        <p className="small">Mot de passe oublié : demandez à l’administrateur un mot de passe temporaire.</p>
      </form>
    </Screen>
  )
}

export function SignupScreen() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)
  const tooShort = [...password].length < PASSWORD_MIN
  const mismatch = confirm !== '' && confirm !== password

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await signup(email, password)
      setDone(true)
    } catch (cause) {
      setError(errorText(cause))
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <Screen title="Demande envoyée" back="/">
        <div className="auth">
          <p className="notice">
            Votre demande est enregistrée. Vous pourrez vous connecter dès que l’administrateur l’aura validée.
          </p>
          <Link to="/connexion" className="btn-primary">Aller à la connexion</Link>
        </div>
      </Screen>
    )
  }

  return (
    <Screen title="Demander un compte" back="/">
      <form className="form" onSubmit={submit}>
        <p className="muted">Chaque demande est validée par l’administrateur avant la première connexion.</p>
        <label className="form-field">
          <span className="label">E-mail</span>
          <input className="text-in" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="form-field">
          <span className="label">Mot de passe ({PASSWORD_MIN} caractères minimum)</span>
          <input className="text-in" type="password" autoComplete="new-password" required minLength={PASSWORD_MIN} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <label className="form-field">
          <span className="label">Confirmer le mot de passe</span>
          <input className="text-in" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        </label>
        {mismatch && <p className="small danger">Les deux mots de passe diffèrent.</p>}
        {error && <p className="notice" role="alert">{error}</p>}
        <button type="submit" className="btn-primary" disabled={busy || !email || tooShort || confirm !== password}>Envoyer la demande</button>
      </form>
    </Screen>
  )
}
