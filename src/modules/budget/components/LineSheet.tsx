import { useState, type FormEvent } from 'react'
import { DAY_ERROR, isDayValid } from '../../../shared/lib/day'
import { Sheet } from '../../../shared/ui/Sheet'
import { removeLine, saveLine } from '../model/actions'
import { isDraftEmpty, toDraft } from '../model/bills'
import type { DraftBill, LineType, Notebook } from '../model/types'
import { useEntityLoans } from '../model/useEntity'

type Props = {
  notebook: Notebook
  /** Position de la ligne éditée ; absente pour une nouvelle ligne. */
  index?: number
  /** Sorte d'une nouvelle ligne. */
  add?: LineType
  onClose: () => void
}

/** Formulaire d'une seule ligne ; rien n'est enregistré avant « Enregistrer ». Tout est mensuel. */
export function LineSheet({ notebook, index, add = 'expense', onClose }: Props) {
  const bill = index === undefined ? undefined : notebook.bills[index]
  const from = bill ? { folder: notebook.id, index: index! } : undefined
  const [draft, setDraft] = useState<DraftBill>(() => (bill ? toDraft(bill) : { type: add, label: '', amount: '' }))
  const loans = useEntityLoans()
  const loanName = loans.find((loan) => loan.id === draft.loan)?.name
  const dayOk = isDayValid(draft.day)
  const ready = dayOk && !isDraftEmpty(draft)

  const change = (patch: Partial<DraftBill>) => setDraft((d) => ({ ...d, ...patch }))
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!ready) return
    saveLine(from, draft, notebook.id)
    onClose()
  }
  const remove = () => {
    if (from) removeLine(from)
    onClose()
  }

  return (
    <Sheet
      title={draft.type === 'day' ? 'Revenu au TJM' : draft.type === 'loan' ? 'Crédit' : bill ? 'Ligne' : 'Nouvelle ligne'}
      onClose={onClose}
      footer={
        <div className="col" style={{ gap: 12 }}>
          <button type="submit" form="line-form" className="btn-primary" disabled={!ready}>Enregistrer</button>
          {bill && <button type="button" className="link-btn danger" style={{ alignSelf: 'center' }} onClick={remove}>Supprimer</button>}
        </div>
      }
    >
      <form id="line-form" className="col" style={{ gap: 16 }} onSubmit={submit}>
        {(draft.type === 'expense' || draft.type === 'income') && (
          <label className="form-field">
            <span className="label">Type</span>
            <select className="text-in" value={draft.type} onChange={(e) => change({ type: e.target.value as LineType })}>
              <option value="expense">Dépense</option>
              <option value="income">Revenu</option>
            </select>
          </label>
        )}
        {draft.type === 'loan' && (
          <label className="form-field">
            <span className="label">Crédit</span>
            <select className="text-in" value={draft.loan ?? ''} onChange={(e) => change({ loan: e.target.value })}>
              {!loanName && <option value={draft.loan ?? ''}>Crédit supprimé</option>}
              {loans.map((loan) => <option key={loan.id} value={loan.id}>{loan.name}</option>)}
            </select>
          </label>
        )}
        <label className="form-field">
          <span className="label">Libellé</span>
          <input className="text-in" autoFocus={!bill} placeholder={(draft.type === 'loan' && loanName) || ''} value={draft.label} onChange={(e) => change({ label: e.target.value })} />
        </label>
        {draft.type !== 'loan' && (
          <label className="form-field">
            <span className="label">{draft.type === 'day' ? 'TJM (€)' : 'Montant par mois (€)'}</span>
            <input className="text-in" inputMode="decimal" placeholder="0" value={draft.amount} onChange={(e) => change({ amount: e.target.value })} />
          </label>
        )}
        {draft.type === 'day' && (
          <label className="form-field">
            <span className="label">Cotisations en % (facultatif)</span>
            <input className="text-in" inputMode="decimal" placeholder="0" value={draft.charges ?? ''} onChange={(e) => change({ charges: e.target.value })} />
          </label>
        )}
        <label className="form-field">
          <span className="label">Jour du mois (facultatif)</span>
          <input className="text-in" inputMode="numeric" placeholder="1–31" aria-invalid={!dayOk} value={draft.day ?? ''} onChange={(e) => change({ day: e.target.value })} />
        </label>
        {!dayOk && <p className="notice" role="alert">{DAY_ERROR}</p>}
      </form>
    </Sheet>
  )
}
