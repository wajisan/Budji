import { memo } from 'react'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { toggleCounted } from '../model/actions'
import { balance, billsOfSide } from '../model/bills'
import type { LedgerSide, Notebook } from '../model/types'

type Props = {
  notebook: Notebook
  /** `side: null` ouvre le renommage. Doit rester stable pour que `memo` serve. */
  onEdit: (target: { id: string; side: LedgerSide | null }) => void
}

const SIDES: { side: LedgerSide; title: string }[] = [
  { side: 'income', title: 'Revenus' },
  { side: 'expense', title: 'Dépenses' },
]

export const NotebookCard = memo(function NotebookCard({ notebook, onEdit }: Props) {
  const { name, bills, countMe } = notebook
  return (
    <article className={countMe ? 'notebook' : 'notebook excluded'}>
      <header className="notebook-head">
        <button type="button" className="notebook-name" onClick={() => onEdit({ id: notebook.id, side: null })} aria-label={`Renommer le carnet ${name}`}>
          {name || 'Sans titre'}
        </button>
        <button type="button" className="badge" aria-pressed={countMe} onClick={() => toggleCounted(notebook.id)} aria-label={countMe ? 'Compté dans le total, exclure' : 'Exclu du total, compter'}>
          {countMe ? 'Compté' : 'Exclu'}
        </button>
      </header>

      {SIDES.map(({ side, title }) => (
        <button key={side} type="button" className="ledger" onClick={() => onEdit({ id: notebook.id, side })} aria-label={`${title} du carnet ${name}, modifier`}>
          <span className="label">{title}</span>
          <ul>
            {billsOfSide(bills, side).map((bill, index) => (
              <li key={index}>
                <span>{bill.label}</span>
                <span className="num">{fmtAmount(Math.abs(bill.value))} €</span>
              </li>
            ))}
          </ul>
        </button>
      ))}

      <footer className="notebook-foot">
        <span className="label">Solde</span>
        <b className="num">{fmtSigned(balance(bills))} €</b>
      </footer>
    </article>
  )
})
