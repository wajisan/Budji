import { useState } from 'react'
import { fmtSigned } from '../../../shared/lib/format'
import { useMediaQuery } from '../../../shared/lib/useMediaQuery'
import { PlusIcon } from '../../../shared/ui/Icons'
import { Screen } from '../../../shared/ui/Screen'
import { addNotebook } from '../model/actions'
import { notebooksStore } from '../model/storage'
import { childrenOf, flatten, folderTotal, grandTotal } from '../model/tree'
import { BudgetDesktop } from './BudgetDesktop'
import type { Editing } from './editing'
import { LedgerSheet } from './LedgerSheet'
import { NotebookCard } from './NotebookCard'
import { NotebookSheet } from './NotebookSheet'
import '../budget.css'

export function BudgetScreen() {
  const notebooks = notebooksStore.use()
  const [editing, setEditing] = useState<Editing>(null)
  const desktop = useMediaQuery('(min-width: 900px)')
  const open = editing ? notebooks.find((n) => n.id === editing.id) : undefined
  const close = () => setEditing(null)
  const add = (parentId?: string) => {
    const { id } = addNotebook(parentId)
    setEditing({ id, side: null })
    return id
  }

  return (
    <Screen title="Budget">
      {desktop ? (
        <BudgetDesktop notebooks={notebooks} onEdit={setEditing} onAdd={add} />
      ) : (
        <>
          <div className="col" style={{ gap: 6 }}>
            <div className="big"><b>{fmtSigned(grandTotal(notebooks))}</b><span>€</span></div>
            <span className="muted">Total restant par mois</span>
          </div>

          <div className="notebooks">
            {flatten(notebooks).map(({ notebook, depth }) => (
              <NotebookCard
                key={notebook.id}
                notebook={notebook}
                depth={depth}
                total={childrenOf(notebooks, notebook.id).length > 0 ? folderTotal(notebooks, notebook) : undefined}
                onEdit={setEditing}
              />
            ))}
          </div>

          <button type="button" className="fab" aria-label="Ajouter un dossier" onClick={() => add()}>
            <PlusIcon size={28} />
          </button>
        </>
      )}

      {open && editing?.side && <LedgerSheet notebook={open} side={editing.side} category={editing.category} onClose={close} />}
      {open && editing?.side === null && <NotebookSheet notebook={open} onClose={close} />}
    </Screen>
  )
}
