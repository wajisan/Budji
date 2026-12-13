import { useState } from 'react'
import { PlusIcon, TrashIcon } from '../../../shared/ui/Icons'
import { Sheet } from '../../../shared/ui/Sheet'
import { saveSide } from '../model/actions'
import { billsOfSide, toDraft } from '../model/bills'
import { CATEGORIES, NO_CATEGORY } from '../model/categories'
import type { DraftBill, LedgerSide, Notebook } from '../model/types'

type Props = {
  notebook: Notebook
  side: LedgerSide
  /** Catégorie proposée aux nouvelles lignes (le bloc d'où l'on vient). */
  category?: string
  onClose: () => void
}

const EMPTY: DraftBill = { label: '', amount: '' }

/** Édite les lignes d'un côté d'un carnet sur un brouillon ; rien n'est enregistré avant « Enregistrer ». */
export function LedgerSheet({ notebook, side, category, onClose }: Props) {
  const blank: DraftBill = category ? { ...EMPTY, category } : EMPTY
  const [drafts, setDrafts] = useState<DraftBill[]>(() => [...billsOfSide(notebook.bills, side).map(toDraft), blank])
  const title = side === 'income' ? 'Revenus' : 'Dépenses'

  const change = (index: number, patch: Partial<DraftBill>) =>
    setDrafts((all) => all.map((d, i) => (i === index ? { ...d, ...patch } : d)))
  // Choisir « Freelance » sur une ligne sans montant propose le TJM, et inversement.
  const changeCategory = (index: number, draft: DraftBill, next: string | undefined) =>
    change(index, next === 'Freelance' && !draft.amount ? { category: next, period: 'day' } : { category: next })
  const changePeriod = (index: number, draft: DraftBill, next: string) => {
    const period = next === 'year' || next === 'day' ? next : undefined
    change(index, period === 'day' && !draft.category ? { period, category: 'Freelance' } : { period })
  }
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
            <input className="text-in amount" placeholder={draft.period === 'day' ? 'TJM' : '0'} aria-label={draft.period === 'day' ? 'TJM en euros' : 'Montant en euros'} inputMode="decimal" value={draft.amount} onChange={(e) => change(index, { amount: e.target.value })} />
            <button type="button" className="icon-btn" aria-label="Supprimer la ligne" onClick={() => remove(index)}>
              <TrashIcon size={20} />
            </button>
            <div className="ledger-edit-meta">
              <select className="text-in" aria-label="Catégorie" value={draft.category ?? ''} onChange={(e) => changeCategory(index, draft, e.target.value || undefined)}>
                <option value="">{NO_CATEGORY}</option>
                {categoryOptions(side, draft.category).map((name) => <option key={name}>{name}</option>)}
              </select>
              <select className="text-in" aria-label="Périodicité" value={draft.period ?? 'month'} onChange={(e) => changePeriod(index, draft, e.target.value)}>
                <option value="month">Par mois</option>
                <option value="year">Par an</option>
                {side === 'income' && <option value="day">TJM × jours</option>}
              </select>
              {draft.period === 'day' && (
                <label className="ledger-charges">
                  <span className="small">Cotisations en % (facultatif)</span>
                  <input className="text-in amount" placeholder="0" inputMode="decimal" value={draft.charges ?? ''} onChange={(e) => change(index, { charges: e.target.value })} />
                </label>
              )}
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setDrafts((all) => [...all, blank])}>
        <PlusIcon size={18} /> Ajouter une ligne
      </button>
    </Sheet>
  )
}

/** Une catégorie inconnue (saisie ailleurs) reste proposée pour ne pas être perdue. */
function categoryOptions(side: LedgerSide, current: string | undefined): readonly string[] {
  return current && !CATEGORIES[side].includes(current) ? [...CATEGORIES[side], current] : CATEGORIES[side]
}
