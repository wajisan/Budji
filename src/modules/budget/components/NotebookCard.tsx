import { memo } from 'react'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { CalendarIcon } from '../../../shared/ui/Icons'
import { toggleCounted } from '../model/actions'
import { balance, billsOfSide, monthly } from '../model/bills'
import type { LedgerSide, Notebook } from '../model/types'

type Props = {
  notebook: Notebook
  /** Profondeur dans l'arborescence, pour le retrait. */
  depth: number
  /** Total sous-dossiers compris ; absent s'il n'y en a pas. */
  total?: number
  /** Présent si le carnet a des lignes au TJM. */
  onCalendar?: (id: string) => void
  /** `side: null` ouvre le renommage. Doit rester stable pour que `memo` serve. */
  onEdit: (target: { id: string; side: LedgerSide | null }) => void
}

const SIDES: { side: LedgerSide; title: string }[] = [
  { side: 'income', title: 'Revenus' },
  { side: 'expense', title: 'Dépenses' },
]

export const NotebookCard = memo(function NotebookCard({ notebook, depth, total, onCalendar, onEdit }: Props) {
  const { name, bills, countMe } = notebook
  return (
    <article className={countMe ? 'notebook' : 'notebook excluded'} style={{ marginLeft: depth * 16 }}>
      <header className="notebook-head">
        <button type="button" className="notebook-name" onClick={() => onEdit({ id: notebook.id, side: null })} aria-label={`Modifier le dossier ${name}`}>
          {name || 'Sans titre'}
        </button>
        <button type="button" className="badge" aria-pressed={countMe} onClick={() => toggleCounted(notebook.id)} aria-label={countMe ? 'Compté dans le total, exclure' : 'Exclu du total, compter'}>
          {countMe ? 'Compté' : 'Exclu'}
        </button>
      </header>

      {SIDES.map(({ side, title }) => (
        <button key={side} type="button" className="ledger" onClick={() => onEdit({ id: notebook.id, side })} aria-label={`${title} du dossier ${name}, modifier`}>
          <span className="label">{title}</span>
          <ul>
            {billsOfSide(bills, side).map((bill, index) => (
              <li key={index}>
                <span>{bill.daily ? `${bill.label || 'Freelance'} · ${bill.daily.days} j` : bill.label}</span>
                <span className="num">{fmtAmount(Math.abs(monthly(bill)))} €</span>
              </li>
            ))}
          </ul>
        </button>
      ))}

      {onCalendar && (
        <button type="button" className="link-btn notebook-calendar" onClick={() => onCalendar(notebook.id)}>
          <CalendarIcon size={18} /> Calendrier
        </button>
      )}

      <footer className="notebook-foot">
        <span className="label">Solde</span>
        <b className="num">{fmtSigned(balance(bills))} €</b>
      </footer>
      {total !== undefined && (
        <footer className="notebook-total">
          <span className="label">Avec les sous-dossiers</span>
          <b className="num">{fmtSigned(total)} €</b>
        </footer>
      )}
    </article>
  )
})
