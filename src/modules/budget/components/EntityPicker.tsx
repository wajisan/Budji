import { useState } from 'react'
import { Link } from 'react-router'
import { fmtSigned } from '../../../shared/lib/format'
import { PencilIcon, PlusIcon } from '../../../shared/ui/Icons'
import { Logo } from '../../../shared/ui/Logo'
import { Screen } from '../../../shared/ui/Screen'
import { useMonth } from '../../cra'
import { addNotebook } from '../model/actions'
import { entityBackground } from '../model/colors'
import { notebooksStore } from '../model/storage'
import { childrenOf, folderTotal } from '../model/tree'
import { useResolvedNotebooks } from '../model/useResolved'
import { MonthPicker } from './MonthPicker'
import { NotebookSheet } from './NotebookSheet'
import '../budget.css'

/** Accueil : choisir l'entité (dossier racine) à gérer, à la façon d'un profil. */
export function EntityPicker() {
  const [view, setView] = useMonth()
  const stored = notebooksStore.use()
  const shown = useResolvedNotebooks(view)
  const [editing, setEditing] = useState<string | null>(null)
  const roots = childrenOf(stored, undefined)
  const open = stored.find((n) => n.id === editing)

  return (
    <Screen title="Entités" lead={<Logo />} actions={<MonthPicker view={view} onChange={setView} />}>
      <div className="entities">
        {roots.map((root) => (
          <div key={root.id} className="entity-wrap">
            <Link to={`/e/${root.id}`} className="entity">
              <span className="entity-avatar" aria-hidden="true" style={{ background: entityBackground(root.color) }}>
                {(root.name.trim()[0] ?? '?').toUpperCase()}
              </span>
              <span className="entity-name">{root.name || 'Sans titre'}</span>
              <span className="entity-total num">{fmtSigned(folderTotal(shown, root))} €</span>
            </Link>
            <button type="button" className="entity-edit" aria-label={`Modifier ${root.name || 'l’entité'}`} onClick={() => setEditing(root.id)}>
              <PencilIcon size={14} />
            </button>
          </div>
        ))}
        <button type="button" className="entity entity-new" onClick={() => setEditing(addNotebook().id)}>
          <span className="entity-avatar" aria-hidden="true"><PlusIcon size={28} /></span>
          <span className="entity-name">Nouvelle entité</span>
        </button>
      </div>

      {open && <NotebookSheet notebook={open} onClose={() => setEditing(null)} />}
    </Screen>
  )
}
