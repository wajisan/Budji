import { Suspense } from 'react'
import { NavLink, Outlet, useParams } from 'react-router'
import { entityBackground, notebooksStore } from '../modules/budget'
import { useDesktop } from '../shared/lib/useMediaQuery'
import { CalendarIcon, ChartIcon, DebitIcon, GridIcon, LoanIcon } from '../shared/ui/Icons'
import { Sidebar, type Tab } from './Sidebar'

/** Choix de l'entité : toujours visible, à côté des vues de l'entité ouverte. */
const HOME: Tab = { to: '/', label: 'Entités', icon: <GridIcon size={20} />, end: true }

/** Cadre d'une entité : barre latérale en large ; sinon onglets en bas, absents des écrans secondaires (`bare`). */
export function Layout({ bare = false }: { bare?: boolean }) {
  const desktop = useDesktop()
  const { entity } = useParams()
  const base = `/e/${entity}`
  const color = notebooksStore.use().find((n) => n.id === entity)?.color
  const apercu: Tab = { to: base, label: 'Aperçu du mois', icon: <ChartIcon size={20} />, end: true }
  const prelevements: Tab = { to: `${base}/prelevements`, label: 'Prélèvements', icon: <DebitIcon size={20} /> }
  const calendar: Tab = { to: `${base}/cra`, label: 'Calendrier', icon: <CalendarIcon size={20} /> }
  const credits: Tab = { to: `${base}/credits`, label: 'Crédits', icon: <LoanIcon size={20} /> }

  return (
    <div className={desktop ? 'app wide' : 'app'}>
      {desktop && <Sidebar tabs={[HOME, apercu, prelevements, calendar, credits]} background={entityBackground(color)} />}
      {/* Suspense local : la navigation reste affichée pendant le chargement d'un module. */}
      <Suspense fallback={<main className="screen" />}>
        <Outlet />
      </Suspense>
      {!desktop && !bare && (
        <nav className="nav" aria-label="Sections">
          {[{ ...apercu, label: 'Aperçu' }, calendar, prelevements, HOME].map((tab: Tab) => (
            <NavLink key={tab.to} to={tab.to} end={tab.end}>
              {tab.icon}
              {tab.label}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}
