import { useState } from 'react'
import { useConfirm } from '../../../shared/ui/ConfirmDialog'
import { Sheet } from '../../../shared/ui/Sheet'
import { moveNotebook, removeNotebook, renameNotebook } from '../model/actions'
import { notebooksStore } from '../model/storage'
import { parentCandidates } from '../model/tree'
import type { Notebook } from '../model/types'

/** Renommer, ranger ou supprimer un dossier. */
export function NotebookSheet({ notebook, onClose }: { notebook: Notebook; onClose: () => void }) {
  const [name, setName] = useState(notebook.name)
  const [parentId, setParentId] = useState(notebook.parentId ?? '')
  const parents = parentCandidates(notebooksStore.use(), notebook.id)
  const confirm = useConfirm()

  const save = () => {
    renameNotebook(notebook.id, name)
    moveNotebook(notebook.id, parentId || undefined)
    onClose()
  }
  const remove = async () => {
    const ok = await confirm({ title: 'Supprimer ce dossier ?', message: `« ${notebook.name} » et ses lignes seront effacés. Ses sous-dossiers remontent d’un cran.`, confirmLabel: 'Supprimer', danger: true })
    if (!ok) return
    removeNotebook(notebook.id)
    onClose()
  }

  return (
    <Sheet
      title="Dossier"
      onClose={onClose}
      footer={
        <div className="col" style={{ gap: 12 }}>
          <button type="button" className="btn-primary" onClick={save} disabled={name.trim() === ''}>Enregistrer</button>
          <button type="button" className="link-btn danger" style={{ alignSelf: 'center' }} onClick={remove}>Supprimer le dossier</button>
        </div>
      }
    >
      <label className="form-field">
        <span className="label">Nom</span>
        <input className="text-in" value={name} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </label>
      <label className="form-field">
        <span className="label">Rangé dans</span>
        <select className="text-in" value={parentId} onChange={(e) => setParentId(e.target.value)}>
          <option value="">Aucun dossier (racine)</option>
          {parents.map(({ notebook: parent, depth }) => (
            <option key={parent.id} value={parent.id}>{'\u00a0\u00a0'.repeat(depth) + parent.name}</option>
          ))}
        </select>
      </label>
    </Sheet>
  )
}
