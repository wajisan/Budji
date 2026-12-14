import { lazy, Suspense, type ReactNode } from 'react'
import { Link, NavLink } from 'react-router'
import { Logo } from '../shared/ui/Logo'
import { ThemeButton } from '../shared/ui/ThemeButton'

// Chargée à part : seul le cadre large a besoin du module budget sur tous les écrans.
const FolderNav = lazy(() => import('../modules/budget').then((m) => ({ default: m.FolderNav })))
const LoanNav = lazy(() => import('../modules/budget').then((m) => ({ default: m.LoanNav })))

export type Tab = { to: string; label: string; icon: ReactNode; end?: boolean }

/** Barre latérale : le logo (retour aux entités), les vues, les crédits de l'entité s'il y en a, puis son arborescence. */
export function Sidebar({ tabs, background }: { tabs: Tab[]; background?: string }) {
  return (
    <aside className="side" data-colored={background ? true : undefined} style={{ background }}>
      <div className="side-brand">
        <Link to="/" aria-label="Entités">
          <b>
            <Logo />
            Budji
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
      <Suspense fallback={null}>
        <LoanNav />
        <FolderNav />
      </Suspense>
    </aside>
  )
}
