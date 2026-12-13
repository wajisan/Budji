import { useState } from 'react'
import { addLoanLine, FolderOptions, notebooksStore, flatten } from '../modules/budget'
import { LoanNewScreen } from '../modules/loans'

/** Nouveau crédit : sa mensualité devient aussi une dépense du dossier choisi. */
export function LoanNewPage() {
  const rows = flatten(notebooksStore.use())
  const [picked, setPicked] = useState<string>()
  const folder = picked ?? rows[0]?.notebook.id ?? ''

  return (
    <LoanNewScreen
      extra={
        <label className="form-field">
          <span className="label">Ajouter la mensualité au dossier</span>
          <select className="text-in" value={folder} onChange={(e) => setPicked(e.target.value)}>
            <option value="">Ne pas l'ajouter</option>
            <FolderOptions rows={rows} />
          </select>
        </label>
      }
      onCreated={(id) => folder && addLoanLine(folder, id)}
    />
  )
}
