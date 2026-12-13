import { useState } from 'react'
import { PlusIcon, TrashIcon } from '../../../shared/ui/Icons'
import { loansStore } from '../../loans'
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

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']

/** Édite les lignes d'un côté d'un carnet sur un brouillon ; rien n'est enregistré avant « Enregistrer ». */
export function LedgerSheet({ notebook, side, category, onClose }: Props) {
  const blank: DraftBill = category ? { ...EMPTY, category } : EMPTY
  const [drafts, setDrafts] = useState<DraftBill[]>(() => [...billsOfSide(notebook.bills, side).map(toDraft), blank])
  const title = side === 'income' ? 'Revenus' : 'Dépenses'
  const loans = loansStore.use()
  const loanName = (id: string | undefined) => loans.find((loan) => loan.id === id)?.name

  const change = (index: number, patch: Partial<DraftBill>) =>
    setDrafts((all) => all.map((d, i) => (i === index ? { ...d, ...patch } : d)))
  // Choisir « Freelance » sur une ligne sans montant propose le TJM, et inversement.
  // De même, « Crédit » propose de reprendre la mensualité d'un prêt enregistré.
  const changeCategory = (index: number, draft: DraftBill, next: string | undefined) => {
    if (next === 'Freelance' && !draft.amount) change(index, { category: next, period: 'day' })
    else if (next === 'Crédit' && !draft.amount && loans.length > 0) change(index, { category: next, period: 'loan', loan: loans[0].id })
    else change(index, { category: next })
  }
  const changePeriod = (index: number, draft: DraftBill, next: string) => {
    const period = next === 'quarter' || next === 'year' || next === 'day' || next === 'loan' ? next : undefined
    if (period === 'day') change(index, { period, category: draft.category ?? 'Freelance' })
    else if (period === 'loan') change(index, { period, amount: '', category: draft.category ?? 'Crédit', loan: draft.loan ?? loans[0]?.id })
    else if (period === 'quarter') change(index, { period, due: draft.due ?? new Date().getMonth() + 1 })
    else change(index, { period })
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
            <input className="text-in" placeholder={(draft.period === 'loan' && loanName(draft.loan)) || 'Libellé'} aria-label="Libellé" value={draft.label} onChange={(e) => change(index, { label: e.target.value })} />
            <input className="text-in amount" disabled={draft.period === 'loan'} placeholder={draft.period === 'day' ? 'TJM' : draft.period === 'loan' ? 'Auto' : '0'} aria-label={draft.period === 'day' ? 'TJM en euros' : 'Montant en euros'} inputMode="decimal" value={draft.amount} onChange={(e) => change(index, { amount: e.target.value })} />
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
                <option value="quarter">Par trimestre</option>
                <option value="year">Par an</option>
                {side === 'income' && <option value="day">TJM × jours</option>}
                {side === 'expense' && (loans.length > 0 || draft.period === 'loan') && <option value="loan">Crédit lié</option>}
              </select>
              {draft.period === 'loan' && (
                <select className="text-in ledger-loan" aria-label="Crédit" value={draft.loan ?? ''} onChange={(e) => change(index, { loan: e.target.value })}>
                  {!loanName(draft.loan) && <option value={draft.loan ?? ''}>Crédit supprimé</option>}
                  {loans.map((loan) => <option key={loan.id} value={loan.id}>{loan.name}</option>)}
                </select>
              )}
              {(draft.period === 'quarter' || draft.period === 'year') && (
                <select className="text-in ledger-loan" aria-label="Mois d'échéance" value={draft.due ?? ''} onChange={(e) => change(index, { due: Number(e.target.value) || undefined })}>
                  <option value="">Réparti sur chaque mois</option>
                  {MONTHS.map((name, i) => <option key={name} value={i + 1}>{draft.period === 'year' ? `Tombe en ${name}` : `Tombe en ${name}, puis tous les 3 mois`}</option>)}
                </select>
              )}
              <label className="ledger-charges">
                <span className="small">{side === 'income' ? 'Reçu le (jour du mois)' : 'Prélevé le (jour du mois)'}</span>
                <input className="text-in amount" placeholder="—" inputMode="numeric" value={draft.day ?? ''} onChange={(e) => change(index, { day: e.target.value })} />
              </label>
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
