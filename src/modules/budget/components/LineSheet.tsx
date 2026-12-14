import { useState, type FormEvent } from 'react'
import { Link, useLocation } from 'react-router'
import { MAIN_CALENDAR } from '../../cra'
import { DAY_ERROR, isDayValid } from '../../../shared/lib/day'
import { ChevronRight } from '../../../shared/ui/Icons'
import { Sheet } from '../../../shared/ui/Sheet'
import { removeLine, saveLine } from '../model/actions'
import { isDraftEmpty, toDraft } from '../model/bills'
import { notebooksStore } from '../model/storage'
import { peerOf } from '../model/transfers'
import { childrenOf, flatten, rootOf } from '../model/tree'
import type { DraftBill, LineType, Notebook } from '../model/types'
import { useEntityLoans } from '../model/useEntity'

type Props = {
  notebook: Notebook
  /** Position de la ligne éditée ; absente pour une nouvelle ligne. */
  index?: number
  /** Sorte d'une nouvelle ligne. */
  add?: LineType
  /** Nouvelle ligne : virement vers une autre entité, son premier dossier proposé. */
  transfer?: boolean
  onClose: () => void
}

/**
 * Formulaire d'une seule ligne, à droite en large ; rien n'est enregistré avant « Enregistrer ». Tout est mensuel.
 * Une ligne au TJM ou un crédit s'y édite comme les autres (libellé, jour, suppression), avec un lien vers son détail.
 * Un revenu ou une dépense peut être relié à un dossier d'une autre entité : c'est un virement entre elles.
 */
export function LineSheet({ notebook, index, add = 'expense', transfer = false, onClose }: Props) {
  const all = notebooksStore.use()
  const root = rootOf(all, notebook.id)
  const bill = index === undefined ? undefined : notebook.bills[index]
  const from = bill ? { folder: notebook.id, index: index! } : undefined
  const otherRoots = childrenOf(all, undefined).filter((n) => n.id !== root)
  const [draft, setDraft] = useState<DraftBill>(() => {
    const start: DraftBill = bill ? toDraft(bill) : { type: add, label: '', amount: '' }
    const peer = bill ? peerOf(all, bill.transfer, root)?.folder : transfer ? otherRoots[0]?.id : undefined
    return peer ? { ...start, peer } : start
  })
  const loans = useEntityLoans()
  const { pathname, search } = useLocation()
  const loanName = loans.find((loan) => loan.id === draft.loan)?.name
  const dayOk = isDayValid(draft.day)
  const ready = dayOk && !isDraftEmpty(draft)
  const plain = draft.type === 'expense' || draft.type === 'income'
  const entity = root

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
  // Lien vers le détail d'une ligne spéciale ; sa flèche retour ramène ici.
  const detail =
    bill && draft.type === 'day'
      ? { to: `/e/${entity}/cra?ligne=${encodeURIComponent(bill.calendar ?? MAIN_CALENDAR)}`, label: 'Jours travaillés au calendrier' }
      : bill && draft.type === 'loan' && draft.loan && loanName
        ? { to: `/e/${entity}/credits/${draft.loan}`, label: `Détail du crédit ${loanName}` }
        : undefined
  const title = draft.type === 'day' ? 'Revenu au TJM' : draft.type === 'loan' ? 'Crédit' : draft.peer ? 'Virement' : bill ? 'Ligne' : 'Nouvelle ligne'

  return (
    <Sheet
      side
      title={title}
      onClose={onClose}
      footer={
        <div className="col" style={{ gap: 12 }}>
          <button type="submit" form="line-form" className="btn-primary" disabled={!ready}>Enregistrer</button>
          {bill && <button type="button" className="link-btn danger" style={{ alignSelf: 'center' }} onClick={remove}>Supprimer</button>}
        </div>
      }
    >
      <form id="line-form" className="col" style={{ gap: 16 }} onSubmit={submit}>
        {detail && (
          <Link to={detail.to} state={{ back: pathname + search }} className="detail-link">
            {detail.label}
            <ChevronRight size={18} />
          </Link>
        )}
        {plain && (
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
        <label className="form-field">
          <span className="label">Jour du mois (facultatif)</span>
          <input className="text-in" inputMode="numeric" placeholder="1–31" aria-invalid={!dayOk} value={draft.day ?? ''} onChange={(e) => change({ day: e.target.value })} />
        </label>
        {!dayOk && <p className="notice" role="alert">{DAY_ERROR}</p>}
        {plain && otherRoots.length > 0 && (
          <label className="form-field">
            <span className="label">{draft.type === 'expense' ? 'Virement vers' : 'Virement reçu de'}</span>
            <select className="text-in" value={draft.peer ?? ''} onChange={(e) => change({ peer: e.target.value || undefined })}>
              <option value="">Aucune autre entité</option>
              {otherRoots.map((other) => (
                <optgroup key={other.id} label={other.name || 'Sans titre'}>
                  {[{ notebook: other, depth: 0 }, ...flatten(all, other.id, 1)].map(({ notebook: folder, depth }) => (
                    <option key={folder.id} value={folder.id}>{'  '.repeat(depth) + (folder.name || 'Sans titre')}</option>
                  ))}
                </optgroup>
              ))}
            </select>
            {draft.peer && <span className="small">Le montant opposé apparaît dans ce dossier ; les deux lignes restent accordées.</span>}
          </label>
        )}
      </form>
    </Sheet>
  )
}
