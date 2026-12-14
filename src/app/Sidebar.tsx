import { lazy, Suspense, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { Logo } from '../shared/ui/Logo'
import { ThemeButton } from '../shared/ui/ThemeButton'
import { AccountBadge } from './auth/AccountBadge'

// Chargée à part : seul le cadre large a besoin du module budget sur tous les écrans.
const FolderNav = lazy(() => import('../modules/budget').then((m) => ({ default: m.FolderNav })))
const LoanNav = lazy(() => import('../modules/budget').then((m) => ({ default: m.LoanNav })))

export type Tab = { to: string; label: string; icon: ReactNode; end?: boolean }

type Props = {
  tabs: Tab[]
  title: string
  background?: string
  /** Sous les vues ; par défaut, les crédits et l'arborescence de l'entité ouverte. */
  children?: ReactNode
}

/** Barre latérale : le logo et un titre (retour aux entités), les vues, puis les crédits et l'arborescence de l'entité. */
export function Sidebar({ tabs, title, background, children }: Props) {
  return (
    <aside className="side" data-colored={background ? true : undefined} style={{ background }}>
      <div className="side-brand">
        <Link to="/" aria-label={`${title} : entités`}>
          <b>
            <Logo />
            <span className="side-title">{title}</span>
          </b>
        </Link>
        <ThemeButton />
      </div>
      <nav className="side-views" aria-label="Sections">
        <span className="side-label">Vues</span>
        {tabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end={tab.end}>
            {tab.icon}
            {tab.label}
          </NavLink>
        ))}
      </nav>
      {children ?? (
        <Suspense fallback={null}>
          <LoanNav />
          <FolderNav />
        </Suspense>
      )}
      <AccountBadge />
    </aside>
  )
}
