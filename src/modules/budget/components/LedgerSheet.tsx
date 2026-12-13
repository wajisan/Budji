import { useState } from 'react'
import { PlusIcon, TrashIcon } from '../../../shared/ui/Icons'
import { Sheet } from '../../../shared/ui/Sheet'
import { saveBills } from '../model/actions'
import { toDraft } from '../model/bills'
import type { DraftBill, LineType, Notebook } from '../model/types'
import { useEntityLoans } from '../model/useEntity'

type Props = {
  notebook: Notebook
  /** Sorte de la ligne neuve proposée en bas. */
  add?: LineType
  onClose: () => void
}

const TYPES: { type: LineType; label: string }[] = [
  { type: 'expense', label: 'Dépense' },
  { type: 'income', label: 'Revenu' },
  { type: 'day', label: 'Revenu au TJM' },
  { type: 'loan', label: 'Crédit' },
]

/** Édite toutes les lignes d'un dossier sur un brouillon ; rien n'est enregistré avant « Enregistrer ». Tout est mensuel. */
export function LedgerSheet({ notebook, add = 'expense', onClose }: Props) {
  const blank = (type: LineType): DraftBill => ({ type, label: '', amount: '' })
  const [drafts, setDrafts] = useState<DraftBill[]>(() => [...notebook.bills.map(toDraft), blank(add)])
  const loans = useEntityLoans()
  const loanName = (id: string | undefined) => loans.find((loan) => loan.id === id)?.name

  const change = (index: number, patch: Partial<DraftBill>) =>
    setDrafts((all) => all.map((d, i) => (i === index ? { ...d, ...patch } : d)))
  const changeType = (index: number, draft: DraftBill, type: LineType) =>
    change(index, type === 'loan' ? { type, amount: '', loan: draft.loan ?? loans[0]?.id } : { type })
  const remove = (index: number) => setDrafts((all) => all.filter((_, i) => i !== index))
  const save = () => {
    saveBills(notebook.id, drafts)
    onClose()
  }

  return (
    <Sheet
      title="Lignes"
      onClose={onClose}
      footer={<button type="button" className="btn-primary" onClick={save}>Enregistrer</button>}
    >
      <span className="muted">{notebook.name} · montants par mois</span>
      <ul className="ledger-edit">
        {drafts.map((draft, index) => (
          <li key={index}>
            <input className="text-in" placeholder={(draft.type === 'loan' && loanName(draft.loan)) || 'Libellé'} aria-label="Libellé" value={draft.label} onChange={(e) => change(index, { label: e.target.value })} />
            <input
              className="text-in amount"
              disabled={draft.type === 'loan'}
              placeholder={draft.type === 'day' ? 'TJM' : draft.type === 'loan' ? 'Auto' : '0'}
              aria-label={draft.type === 'day' ? 'TJM en euros' : 'Montant par mois en euros'}
              inputMode="decimal"
              value={draft.amount}
              onChange={(e) => change(index, { amount: e.target.value })}
            />
            <button type="button" className="icon-btn" aria-label="Supprimer la ligne" onClick={() => remove(index)}>
              <TrashIcon size={20} />
            </button>
            <div className="ledger-edit-meta">
              <select className="text-in" aria-label="Sorte de ligne" value={draft.type} onChange={(e) => changeType(index, draft, e.target.value as LineType)}>
                {TYPES.filter(({ type }) => type !== 'loan' || loans.length > 0 || draft.type === 'loan').map(({ type, label }) => (
                  <option key={type} value={type}>{label}</option>
                ))}
              </select>
              {draft.type === 'loan' && (
                <select className="text-in ledger-loan" aria-label="Crédit" value={draft.loan ?? ''} onChange={(e) => change(index, { loan: e.target.value })}>
                  {!loanName(draft.loan) && <option value={draft.loan ?? ''}>Crédit supprimé</option>}
                  {loans.map((loan) => <option key={loan.id} value={loan.id}>{loan.name}</option>)}
                </select>
              )}
              <label className="ledger-charges">
                <span className="small">{draft.type === 'income' || draft.type === 'day' ? 'Reçu le (jour du mois)' : 'Prélevé le (jour du mois)'}</span>
                <input className="text-in amount" placeholder="—" inputMode="numeric" value={draft.day ?? ''} onChange={(e) => change(index, { day: e.target.value })} />
              </label>
              {draft.type === 'day' && (
                <label className="ledger-charges">
                  <span className="small">Cotisations en % (facultatif)</span>
                  <input className="text-in amount" placeholder="0" inputMode="decimal" value={draft.charges ?? ''} onChange={(e) => change(index, { charges: e.target.value })} />
                </label>
              )}
            </div>
          </li>
        ))}
      </ul>
      <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setDrafts((all) => [...all, blank(add)])}>
        <PlusIcon size={18} /> Ajouter une ligne
      </button>
    </Sheet>
  )
}
