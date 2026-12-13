import { useState } from 'react'
import { Link } from 'react-router'
import { PlusIcon } from '../../../shared/ui/Icons'
import type { LineType } from '../model/types'

export type AddChoice = Exclude<LineType, 'loan'> | 'folder'

type Props = {
  onAdd: (choice: AddChoice) => void
  /** Page de création d'un crédit rangé dans le dossier affiché. */
  loanTo: string
}

const ITEMS: { choice: AddChoice; title: string; hint: string }[] = [
  { choice: 'expense', title: 'Dépense', hint: 'Un montant par mois' },
  { choice: 'income', title: 'Revenu', hint: 'Un montant par mois' },
  { choice: 'day', title: 'Revenu au TJM', hint: 'TJM × jours cochés au calendrier' },
  { choice: 'folder', title: 'Sous-dossier', hint: 'Un tableau à part dans ce dossier' },
]

/** Bouton « + » de l'aperçu : ajoute dans le dossier affiché. */
export function AddMenu({ onAdd, loanTo }: Props) {
  const [open, setOpen] = useState(false)

  return (
    <div className="add-menu" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button type="button" className="icon-btn add-button" aria-label="Ajouter" aria-expanded={open} onClick={() => setOpen(!open)}>
        <PlusIcon size={20} />
      </button>
      {open && (
        <>
          <div className="add-backdrop" onClick={() => setOpen(false)} />
          <div className="add-panel">
            {ITEMS.map((item) => (
              <button
                key={item.choice}
                type="button"
                className="add-item"
                onClick={() => {
                  setOpen(false)
                  onAdd(item.choice)
                }}
              >
                <b>{item.title}</b>
                <span className="small">{item.hint}</span>
              </button>
            ))}
            <Link to={loanTo} className="add-item">
              <b>Crédit</b>
              <span className="small">Sa mensualité devient une dépense du dossier</span>
            </Link>
          </div>
        </>
      )}
    </div>
  )
}
