import { Navigate, Outlet, useParams } from 'react-router'
import { childrenOf, notebooksStore } from '../modules/budget'

/** Une entité inconnue (supprimée, mauvais lien) renvoie à l'accueil ; sinon, ses écrans. */
export function EntityGate() {
  const { entity } = useParams()
  const roots = childrenOf(notebooksStore.use(), undefined)
  if (!roots.some((root) => root.id === entity)) return <Navigate to="/" replace />
  return <Outlet />
}
