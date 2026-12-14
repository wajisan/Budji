import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { addLoanLine, entityOf, flatten, FolderOptions, notebooksStore, useEntityId } from '../modules/budget'
import { LoanNewScreen } from '../modules/loans'

/** Nouveau crédit de l'entité ouverte : sa mensualité devient une dépense du dossier choisi (celui d'où l'on vient). */
export function LoanNewPage() {
  const entity = useEntityId()
  const [params] = useSearchParams()
  const from = params.get('dossier')
  const all = notebooksStore.use()
  const root = entityOf(all, entity)[0]
  const rows = root ? [{ notebook: root, depth: 0 }, ...flatten(all, entity, 1)] : []
  const [picked, setPicked] = useState<string>()
  // Ouvert depuis un dossier : le crédit y va, sans choix à faire.
  const fixed = rows.some((row) => row.notebook.id === from) ? from! : undefined
  const folder = fixed ?? picked ?? entity
  const back = from && from !== entity ? `/e/${entity}?dossier=${from}` : `/e/${entity}`

  return (
    <LoanNewScreen
      entity={entity}
      back={back}
      extra={
        fixed ? undefined : <label className="form-field">
          <span className="label">Dossier</span>
          <select className="text-in" value={folder} onChange={(e) => setPicked(e.target.value)}>
            <FolderOptions rows={rows} />
          </select>
        </label>
      }
      onCreated={(id) => addLoanLine(folder, id)}
    />
  )
}
