import { Suspense } from 'react'
import { NavLink, Outlet } from 'react-router'
import { childrenOf, entityBackground, notebooksStore } from '../modules/budget'
import { useDesktop } from '../shared/lib/useMediaQuery'
import { GridIcon } from '../shared/ui/Icons'
import { Sidebar } from './Sidebar'
import { GuestImport } from './auth/GuestImport'

/** Cadre de l'accueil (choix de l'entité) : en large, la barre latérale titrée « Budji », avec la liste des entités. */
export function HomeLayout() {
  const desktop = useDesktop()
  const roots = childrenOf(notebooksStore.use(), undefined)
  return (
    <div className={desktop ? 'app wide' : 'app'}>
      {desktop && (
        <Sidebar title="Budji" tabs={[{ to: '/', label: 'Entités', icon: <GridIcon size={20} />, end: true }]}>
          {roots.length > 0 && (
            <nav className="side-views" aria-label="Entités">
              <span className="side-label">Entités</span>
              {roots.map((root) => (
                <NavLink key={root.id} to={`/e/${root.id}`}>
                  <span className="side-dot" aria-hidden="true" style={{ background: entityBackground(root.color) }}>
                    {(root.name.trim()[0] ?? '?').toUpperCase()}
                  </span>
                  {root.name || 'Sans titre'}
                </NavLink>
              ))}
            </nav>
          )}
        </Sidebar>
      )}
      <Suspense fallback={<main className="screen" />}>
        <Outlet />
      </Suspense>
      <GuestImport />
    </div>
  )
}
