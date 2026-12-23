import { Suspense } from 'react'
import { NavLink, Outlet, useParams } from 'react-router'
import { entityBackground, entityOf, notebooksStore } from '../modules/budget'
import { useDesktop } from '../shared/lib/useMediaQuery'
import { CalendarIcon, ChartIcon, DebitIcon, GridIcon } from '../shared/ui/Icons'
import { Sidebar, type Tab } from './Sidebar'

/** Choix de l'entité : toujours visible, à côté des vues de l'entité ouverte. */
const HOME: Tab = { to: '/', label: 'Entités', icon: <GridIcon size={20} />, end: true }

/**
 * Cadre d'une entité : barre latérale en large ; sinon onglets en bas, absents des écrans secondaires (`bare`).
 * « Jours travaillés » n'est proposé que si l'entité a une ligne au TJM ; les crédits sont listés par la barre elle-même.
 */
export function Layout({ bare = false }: { bare?: boolean }) {
  const desktop = useDesktop()
  const { entity } = useParams()
  const base = `/e/${entity}`
  const all = notebooksStore.use()
  const root = all.find((n) => n.id === entity)
  const color = root?.color
  const daily = entityOf(all, entity ?? '').some((n) => n.bills.some((bill) => bill.period === 'day'))
  const apercu: Tab = { to: base, label: 'Aperçu du mois', icon: <ChartIcon size={20} />, end: true }
  const prelevements: Tab = { to: `${base}/prelevements`, label: 'Prélèvements', icon: <DebitIcon size={20} /> }
  const calendar: Tab = { to: `${base}/cra`, label: 'Jours travaillés', icon: <CalendarIcon size={20} /> }

  return (
    <div className={desktop ? 'app wide' : 'app in-entity'}>
      {desktop && <Sidebar tabs={[HOME, apercu, prelevements, ...(daily ? [calendar] : [])]} title={root?.name || 'Sans titre'} background={entityBackground(color)} />}
      {/* Suspense local : la navigation reste affichée pendant le chargement d'un module. */}
      <Suspense fallback={<main className="screen" />}>
        <Outlet />
      </Suspense>
      {!desktop && !bare && (
        <nav className="nav" aria-label="Sections">
          {[{ ...apercu, label: 'Aperçu' }, ...(daily ? [{ ...calendar, label: 'Jours' }] : []), prelevements, HOME].map((tab: Tab) => (
            <NavLink key={tab.to} to={tab.to} end={tab.end}>
              <span className="nav-icon">{tab.icon}</span>
              {tab.label}
            </NavLink>
          ))}
        </nav>
      )}
    </div>
  )
}
