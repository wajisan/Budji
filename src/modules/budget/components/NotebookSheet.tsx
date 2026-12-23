import { useState } from 'react'
import { useConfirm } from '../../../shared/ui/ConfirmDialog'
import { Sheet } from '../../../shared/ui/Sheet'
import { moveNotebook, removeNotebook, renameNotebook, setColor } from '../model/actions'
import { ENTITY_COLORS, entityBackground, type EntityColor } from '../model/colors'
import { notebooksStore } from '../model/storage'
import { parentCandidates, removalCount, removalText } from '../model/tree'
import type { Notebook } from '../model/types'

type Props = {
  notebook: Notebook
  onClose: () => void
  /** Entité tout juste créée : on ne demande pas où la ranger, et fermer sans enregistrer l'abandonne. */
  creating?: boolean
}

/** Renommer, ranger ou supprimer un dossier ; une entité (racine) choisit aussi la couleur de son icône. */
export function NotebookSheet({ notebook, onClose, creating = false }: Props) {
  const [name, setName] = useState(notebook.name)
  const [parentId, setParentId] = useState(notebook.parentId ?? '')
  const [color, setPicked] = useState<EntityColor | undefined>(notebook.color)
  const parents = parentCandidates(notebooksStore.use(), notebook.id)
  const confirm = useConfirm()
  const root = parentId === ''

  const save = () => {
    renameNotebook(notebook.id, name)
    moveNotebook(notebook.id, parentId || undefined)
    setColor(notebook.id, root ? color : undefined)
    onClose()
  }
  const cancel = () => {
    if (creating) removeNotebook(notebook.id)
    onClose()
  }
  const remove = async () => {
    const { folders, lines } = removalCount(notebooksStore.get(), [], [notebook.id])
    const inside = folders > 1 ? `${removalText({ folders: folders - 1, lines: 0 }).replace('dossier', 'sous-dossier')} et ` : ''
    const ok = await confirm({
      title: `Supprimer « ${notebook.name || 'Sans titre'} » ?`,
      message: `Cette suppression efface ${inside}${removalText({ folders: 0, lines })}. Êtes-vous sûr ?`,
      confirmLabel: 'Supprimer',
      danger: true,
    })
    if (!ok) return
    removeNotebook(notebook.id)
    onClose()
  }

  return (
    <Sheet
      title={creating ? 'Nouvelle entité' : notebook.parentId === undefined ? 'Modifier l’entité' : 'Modifier le dossier'}
      onClose={cancel}
      footer={
        <div className="col" style={{ gap: 12 }}>
          <button type="button" className="btn-primary" onClick={save} disabled={name.trim() === ''}>Enregistrer</button>
          {!creating && <button type="button" className="link-btn danger" style={{ alignSelf: 'center' }} onClick={remove}>Supprimer</button>}
        </div>
      }
    >
      <label className="form-field">
        <span className="label">Nom</span>
        <input className="text-in" value={name} autoFocus onFocus={(e) => e.target.select()} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && save()} />
      </label>
      {root && (
        <fieldset className="form-field swatches">
          <legend className="label">Couleur de l’icône</legend>
          <div className="swatch-row">
            {[undefined, ...ENTITY_COLORS].map((option) => (
              <button
                key={option ?? 'aucune'}
                type="button"
                className="swatch"
                aria-label={option ?? 'Gris'}
                aria-pressed={option === color}
                style={{ background: entityBackground(option) }}
                onClick={() => setPicked(option)}
              />
            ))}
          </div>
        </fieldset>
      )}
      {!creating && (
      <label className="form-field">
        <span className="label">Rangé dans</span>
        <select className="text-in" value={parentId} onChange={(e) => setParentId(e.target.value)}>
          <option value="">Aucun dossier (entité)</option>
          {parents.map(({ notebook: parent, depth }) => (
            <option key={parent.id} value={parent.id}>{'  '.repeat(depth) + parent.name}</option>
          ))}
        </select>
      </label>
      )}
    </Sheet>
  )
}
