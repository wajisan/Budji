import { useState } from 'react'
import { fmtSigned } from '../../../shared/lib/format'
import { PlusIcon } from '../../../shared/ui/Icons'
import { Screen } from '../../../shared/ui/Screen'
import { addNotebook } from '../model/actions'
import { grandTotal } from '../model/bills'
import { notebooksStore } from '../model/storage'
import type { LedgerSide } from '../model/types'
import { LedgerSheet } from './LedgerSheet'
import { NotebookCard } from './NotebookCard'
import { NotebookSheet } from './NotebookSheet'
import '../budget.css'

/** Ce qui est ouvert en édition : le nom d'un carnet, ou un de ses côtés. */
type Editing = { id: string; side: LedgerSide | null } | null

export function BudgetScreen() {
  const notebooks = notebooksStore.use()
  const [editing, setEditing] = useState<Editing>(null)
  const total = grandTotal(notebooks)
  const open = editing ? notebooks.find((n) => n.id === editing.id) : undefined
  const close = () => setEditing(null)

  return (
    <Screen title="Budget">
      <div className="col" style={{ gap: 6 }}>
        <div className="big"><b>{fmtSigned(total)}</b><span>€</span></div>
        <span className="muted">Total restant des carnets comptés</span>
      </div>

      <div className="notebooks">
        {notebooks.map((notebook) => (
          <NotebookCard
            key={notebook.id}
            notebook={notebook}
            onEdit={setEditing}
          />
        ))}
      </div>

      <button type="button" className="fab" aria-label="Ajouter un carnet" onClick={() => setEditing({ id: addNotebook().id, side: null })}>
        <PlusIcon size={28} />
      </button>

      {open && editing?.side && <LedgerSheet notebook={open} side={editing.side} onClose={close} />}
      {open && editing?.side === null && <NotebookSheet notebook={open} onClose={close} />}
    </Screen>
  )
}
