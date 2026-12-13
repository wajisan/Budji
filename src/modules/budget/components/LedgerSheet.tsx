import { useState } from 'react'
import { PlusIcon, TrashIcon } from '../../../shared/ui/Icons'
import { Sheet } from '../../../shared/ui/Sheet'
import { saveSide } from '../model/actions'
import { billsOfSide, toDraft } from '../model/bills'
import type { DraftBill, LedgerSide, Notebook } from '../model/types'

type Props = { notebook: Notebook; side: LedgerSide; onClose: () => void }

const EMPTY: DraftBill = { label: '', amount: '' }

/** Édite les lignes d'un côté d'un carnet sur un brouillon ; rien n'est enregistré avant « Enregistrer ». */
export function LedgerSheet({ notebook, side, onClose }: Props) {
  const [drafts, setDrafts] = useState<DraftBill[]>(() => [...billsOfSide(notebook.bills, side).map(toDraft), EMPTY])
  const title = side === 'income' ? 'Revenus' : 'Dépenses'

  const change = (index: number, patch: Partial<DraftBill>) =>
    setDrafts((all) => all.map((d, i) => (i === index ? { ...d, ...patch } : d)))
  const remove = (index: number) => setDrafts((all) => all.filter((_, i) => i !== index))
  const save = () => {
    saveSide(notebook.id, side, drafts)
    onClose()
  }

  return (
    <Sheet
      title={title}
      onClose={onClose}
      footer={<button type="button" className="btn-primary" onClick={save}>Enregistrer</button>}
    >
      <span className="muted">{notebook.name}</span>
      <ul className="ledger-edit">
        {drafts.map((draft, index) => (
          <li key={index}>
            <input className="text-in" placeholder="Libellé" aria-label="Libellé" value={draft.label} onChange={(e) => change(index, { label: e.target.value })} />
            <input className="text-in amount" placeholder="0" aria-label="Montant en euros" inputMode="decimal" value={draft.amount} onChange={(e) => change(index, { amount: e.target.value })} />
            <button type="button" className="icon-btn" aria-label="Supprimer la ligne" onClick={() => remove(index)}>
              <TrashIcon size={20} />
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setDrafts((all) => [...all, EMPTY])}>
        <PlusIcon size={18} /> Ajouter une ligne
      </button>
    </Sheet>
  )
}
