import { useState } from 'react'
import { Link } from 'react-router'
import { PlusIcon } from '../../../shared/ui/Icons'
import { flatten } from '../model/tree'
import type { LedgerSide, Notebook } from '../model/types'

type Props = {
  notebooks: readonly Notebook[]
  /** `id` absent : aucun dossier n'existe encore. */
  onAdd: (side: LedgerSide, id: string | undefined) => void
}

const ITEMS: { side: LedgerSide; title: string; hint: string }[] = [
  { side: 'expense', title: 'Dépense', hint: 'Fixe, annuelle ou mensualité d’un crédit' },
  { side: 'income', title: 'Revenu', hint: 'Fixe, ou calculé au TJM' },
]

/** Bouton « Ajouter » : choisit le dossier, puis le type de ligne. */
export function AddMenu({ notebooks, onAdd }: Props) {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState<string>()
  const rows = flatten(notebooks)
  const target = rows.find((row) => row.notebook.id === picked)?.notebook.id ?? rows[0]?.notebook.id

  return (
    <div className="add-menu" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button type="button" className="link-btn add-button" aria-expanded={open} onClick={() => setOpen(!open)}>
        <PlusIcon size={16} /> Ajouter
      </button>
      {open && (
        <>
          <div className="add-backdrop" onClick={() => setOpen(false)} />
          <div className="add-panel">
            {rows.length > 0 && (
              <label className="form-field">
                <span className="small">Dans le dossier</span>
                <select className="text-in" value={target} onChange={(e) => setPicked(e.target.value)}>
                  {rows.map(({ notebook, depth }) => (
                    <option key={notebook.id} value={notebook.id}>{'  '.repeat(depth) + (notebook.name || 'Sans titre')}</option>
                  ))}
                </select>
              </label>
            )}
            {ITEMS.map((item) => (
              <button
                key={item.side}
                type="button"
                className="add-item"
                onClick={() => {
                  setOpen(false)
                  onAdd(item.side, target)
                }}
              >
                <b>{item.title}</b>
                <span className="small">{item.hint}</span>
              </button>
            ))}
            <Link to="/credits/nouveau" className="add-item">
              <b>Crédit</b>
              <span className="small">Calcule la mensualité et l'échéancier</span>
            </Link>
          </div>
        </>
      )}
    </div>
  )
}
