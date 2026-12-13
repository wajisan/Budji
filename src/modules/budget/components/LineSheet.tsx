import { useState, type FormEvent } from 'react'
import { Sheet } from '../../../shared/ui/Sheet'
import { removeLine, saveLine } from '../model/actions'
import { isDraftEmpty, toDraft } from '../model/bills'
import { flatten } from '../model/tree'
import type { DraftBill, LineType, Notebook } from '../model/types'
import { useEntityLoans, useEntityStored } from '../model/useEntity'
import { AmountInput } from './AmountInput'
import { FolderOptions } from './FolderOptions'

type Props = {
  notebook: Notebook
  /** Position de la ligne éditée ; absente pour une nouvelle ligne. */
  index?: number
  /** Sorte d'une nouvelle ligne. */
  add?: LineType
  onClose: () => void
}

const TYPES: { type: LineType; label: string }[] = [
  { type: 'amount', label: 'Montant par mois' },
  { type: 'day', label: 'Revenu au TJM' },
  { type: 'loan', label: 'Crédit' },
]

/** Formulaire d'une seule ligne ; rien n'est enregistré avant « Enregistrer ». Tout est mensuel. */
export function LineSheet({ notebook, index, add = 'amount', onClose }: Props) {
  const bill = index === undefined ? undefined : notebook.bills[index]
  const from = bill ? { folder: notebook.id, index: index! } : undefined
  const [draft, setDraft] = useState<DraftBill>(() => (bill ? toDraft(bill) : { type: add, label: '', amount: '' }))
  const [folder, setFolder] = useState(notebook.id)
  const loans = useEntityLoans()
  const all = useEntityStored()
  const rows = all[0] ? [{ notebook: all[0], depth: 0 }, ...flatten(all, all[0].id, 1)] : []
  const loanName = loans.find((loan) => loan.id === draft.loan)?.name

  const change = (patch: Partial<DraftBill>) => setDraft((d) => ({ ...d, ...patch }))
  const changeType = (type: LineType) => change(type === 'loan' ? { type, amount: '', loan: draft.loan ?? loans[0]?.id } : { type })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (isDraftEmpty(draft)) return
    saveLine(from, draft, folder)
    onClose()
  }
  const remove = () => {
    if (from) removeLine(from)
    onClose()
  }

  return (
    <Sheet
      title={bill ? 'Ligne' : 'Nouvelle ligne'}
      onClose={onClose}
      footer={
        <div className="col" style={{ gap: 12 }}>
          <button type="submit" form="line-form" className="btn-primary" disabled={isDraftEmpty(draft)}>Enregistrer</button>
          {bill && <button type="button" className="link-btn danger" style={{ alignSelf: 'center' }} onClick={remove}>Supprimer</button>}
        </div>
      }
    >
      <form id="line-form" className="col" style={{ gap: 16 }} onSubmit={submit}>
        <label className="form-field">
          <span className="label">Sorte</span>
          <select className="text-in" value={draft.type} onChange={(e) => changeType(e.target.value as LineType)}>
            {TYPES.filter(({ type }) => type !== 'loan' || loans.length > 0 || draft.type === 'loan').map(({ type, label }) => (
              <option key={type} value={type}>{label}</option>
            ))}
          </select>
        </label>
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
            <span className="label">{draft.type === 'day' ? 'TJM (€)' : 'Montant par mois (€), négatif pour une dépense'}</span>
            {draft.type === 'day' ? (
              <input className="text-in" inputMode="decimal" placeholder="0" value={draft.amount} onChange={(e) => change({ amount: e.target.value })} />
            ) : (
              <AmountInput value={draft.amount} onChange={(amount) => change({ amount })} />
            )}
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
          <input className="text-in" inputMode="numeric" placeholder="1–31" value={draft.day ?? ''} onChange={(e) => change({ day: e.target.value })} />
        </label>
        <label className="form-field">
          <span className="label">Dossier</span>
          <select className="text-in" value={folder} onChange={(e) => setFolder(e.target.value)}>
            <FolderOptions rows={rows} />
          </select>
        </label>
      </form>
    </Sheet>
  )
}
