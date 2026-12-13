import { lazy, Suspense, type ReactNode } from 'react'
import { NavLink } from 'react-router'
import { Logo } from '../shared/ui/Logo'
import { ThemeButton } from '../shared/ui/ThemeButton'

// Chargée à part : seul le cadre large a besoin du module budget sur tous les écrans.
const FolderNav = lazy(() => import('../modules/budget').then((m) => ({ default: m.FolderNav })))

export function Sidebar({ tabs }: { tabs: { to: string; label: string; icon: ReactNode }[] }) {
  return (
    <aside className="side">
      <div className="side-brand">
        <b>
          <Logo />
          Budji
        </b>
        <ThemeButton />
      </div>
      <nav className="side-views" aria-label="Sections">
        <span className="side-label">Vues</span>
        {tabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end={tab.to === '/'}>
            {tab.icon}
            {tab.label}
          </NavLink>
        ))}
      </nav>
      <Suspense fallback={null}>
        <FolderNav />
      </Suspense>
    </aside>
  )
}
