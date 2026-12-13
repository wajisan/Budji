import { useMemo } from 'react'
import { useParams } from 'react-router'
import type { MonthView } from '../../cra'
import { loansStore } from '../../loans'
import { entityLoans } from './entityLoans'
import { notebooksStore } from './storage'
import { entityOf } from './tree'
import { useResolvedNotebooks } from './useResolved'

/** Identifiant de l'entité ouverte (dossier racine), lu dans l'URL `/e/:entity`. */
export function useEntityId(): string {
  return useParams().entity ?? ''
}

/** Carnets de l'entité ouverte, racine en premier, chiffrés pour le mois. */
export function useEntityResolved(view: MonthView) {
  const entity = useEntityId()
  const shown = useResolvedNotebooks(view)
  return useMemo(() => entityOf(shown, entity), [shown, entity])
}

/** Carnets enregistrés de l'entité ouverte, racine en premier. */
export function useEntityStored() {
  const entity = useEntityId()
  const stored = notebooksStore.use()
  return useMemo(() => entityOf(stored, entity), [stored, entity])
}

/** Crédits de l'entité ouverte. */
export function useEntityLoans() {
  const entity = useEntityId()
  const loans = loansStore.use()
  const all = notebooksStore.use()
  return useMemo(() => entityLoans(loans, all, entity), [loans, all, entity])
}

/** Adresse de l'aperçu d'un dossier ; la racine est l'aperçu de l'entité. */
export const folderPath = (entity: string, folder: string) => (folder === entity ? `/e/${entity}` : `/e/${entity}?dossier=${folder}`)
