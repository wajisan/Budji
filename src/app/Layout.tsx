import { Suspense, type ReactNode } from 'react'
import { NavLink, Outlet } from 'react-router'
import { useDesktop } from '../shared/lib/useMediaQuery'
import { CalendarIcon, ChartIcon, DebitIcon, LoanIcon, WalletIcon } from '../shared/ui/Icons'
import { Sidebar } from './Sidebar'

type Tab = { to: string; label: string; icon: ReactNode }

const CALENDAR: Tab = { to: '/cra', label: 'Calendrier', icon: <CalendarIcon size={20} /> }

const DEBITS: Tab = { to: '/prelevements', label: 'Prélèvements', icon: <DebitIcon size={20} /> }

/** Barre latérale : les dossiers y remplacent l'entrée « Budgets ». */
const VIEWS: Tab[] = [
  { to: '/', label: 'Aperçu du mois', icon: <ChartIcon size={20} /> },
  DEBITS,
  CALENDAR,
  { to: '/credits', label: 'Crédits', icon: <LoanIcon size={20} /> },
]

/** Onglets mobiles : l'aperçu et les crédits sont dans « Budgets ». */
const TABS: Tab[] = [{ to: '/budget', label: 'Budgets', icon: <WalletIcon size={20} /> }, CALENDAR, DEBITS]

/** Cadre : barre latérale en large ; sinon onglets en bas, absents des écrans secondaires (`bare`). */
export function Layout({ bare = false }: { bare?: boolean }) {
  const desktop = useDesktop()
  return (
    <div className={desktop ? 'app wide' : 'app'}>
      {desktop && <Sidebar tabs={VIEWS} />}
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
