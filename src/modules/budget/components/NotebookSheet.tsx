import { useState } from 'react'
import { useConfirm } from '../../../shared/ui/ConfirmDialog'
import { Sheet } from '../../../shared/ui/Sheet'
import { removeNotebook, renameNotebook } from '../model/actions'
import type { Notebook } from '../model/types'

/** Renommer ou supprimer un carnet. */
export function NotebookSheet({ notebook, onClose }: { notebook: Notebook; onClose: () => void }) {
  const [name, setName] = useState(notebook.name)
  const confirm = useConfirm()

  const save = () => {
    renameNotebook(notebook.id, name)
    onClose()
  }
  const remove = async () => {
    const ok = await confirm({ title: 'Supprimer ce carnet ?', message: `« ${notebook.name} » et toutes ses lignes seront effacés.`, confirmLabel: 'Supprimer', danger: true })
    if (!ok) return
    removeNotebook(notebook.id)
    onClose()
  }

  return (
    <Sheet
      title="Carnet"
      onClose={onClose}
      footer={
        <div className="col" style={{ gap: 12 }}>
          <button type="button" className="btn-primary" onClick={save} disabled={name.trim() === ''}>Enregistrer</button>
          <button type="button" className="link-btn danger" style={{ alignSelf: 'center' }} onClick={remove}>Supprimer le carnet</button>
        </div>
      }
    >
      <label className="form-field">
        <span className="label">Nom</span>
        <input className="text-in" value={name} autoFocus onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </label>
    </Sheet>
  )
}
