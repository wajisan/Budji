import { Suspense, type ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router'
import { useDesktop } from '../shared/lib/useMediaQuery'
import { CalendarIcon, LoanIcon, WalletIcon } from '../shared/ui/Icons'
import { Sidebar } from './Sidebar'

const TABS: { to: string; label: string; icon: ReactNode }[] = [
  { to: '/budget', label: 'Budget', icon: <WalletIcon size={20} /> },
  { to: '/cra', label: 'CRA', icon: <CalendarIcon size={20} /> },
  { to: '/credits', label: 'Crédits', icon: <LoanIcon size={20} /> },
]

/** Cadre : barre latérale en large ; sinon onglets en bas, absents des écrans secondaires (`bare`). */
export function Layout({ bare = false }: { bare?: boolean }) {
  const desktop = useDesktop()
  return (
    <div className={desktop ? 'app wide' : 'app'}>
      {desktop && <Sidebar tabs={TABS} />}
      {/* Suspense local : la navigation reste affichée pendant le chargement d'un module. */}
      <Suspense fallback={<main className="screen" />}>
        <Outlet />
      </Suspense>
      {!desktop && !bare && (
        <nav className="nav" aria-label="Sections">
          {TABS.map((tab) => (
            <NavLink key={tab.to} to={tab.to}>
              {tab.icon}
              {tab.label}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}
