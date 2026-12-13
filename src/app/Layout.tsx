import { Suspense, type ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router'
import { CalendarIcon, LoanIcon, WalletIcon } from '../shared/ui/Icons'

const TABS: { to: string; label: string; icon: ReactNode }[] = [
  { to: '/budget', label: 'Budget', icon: <WalletIcon size={24} /> },
  { to: '/cra', label: 'CRA', icon: <CalendarIcon size={24} /> },
  { to: '/credits', label: 'Crédits', icon: <LoanIcon size={24} /> },
]

export function Layout() {
  return (
    <div className="app">
      {/* Suspense local : la barre reste affichée pendant le chargement d'un module. */}
      <Suspense fallback={<main className="screen" />}>
        <Outlet />
      </Suspense>
      <nav className="nav" aria-label="Sections">
        {TABS.map((tab) => (
          <NavLink key={tab.to} to={tab.to}>
            {tab.icon}
            {tab.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}

/** Écran secondaire : même cadre, sans barre de navigation. */
export function PlainLayout() {
  return (
    <div className="app">
      <Suspense fallback={<main className="screen" />}>
        <Outlet />
      </Suspense>
    </div>
  )
}
