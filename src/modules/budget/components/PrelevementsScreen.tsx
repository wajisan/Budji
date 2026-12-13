import { useState } from 'react'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { useDesktop } from '../../../shared/lib/useMediaQuery'
import { Screen } from '../../../shared/ui/Screen'
import { useMonth } from '../../cra'
import { debitSchedule, daysInMonth, type Debit } from '../model/debits'
import { overview } from '../model/overview'
import { notebooksStore } from '../model/storage'
import { useResolvedNotebooks } from '../model/useResolved'
import { billName } from './billText'
import type { Editing } from './editing'
import { LedgerSheet } from './LedgerSheet'
import { MonthPicker } from './MonthPicker'
import { PrelevementForm } from './PrelevementForm'
import '../budget.css'

export function PrelevementsScreen() {
  const [view, setView] = useMonth()
  const stored = notebooksStore.use()
  const data = overview(useResolvedNotebooks(view))
  const days = daysInMonth(view)
  const debits = debitSchedule(data, days)
  const [editing, setEditing] = useState<Editing>(null)
  const open = editing?.side ? stored.find((n) => n.id === editing.id) : undefined
  const edit = (debit: Debit) => setEditing({ id: debit.line.folder.id, side: debit.amount > 0 ? 'income' : 'expense' })
  const last = debits.at(-1)?.after ?? 0
  const desktop = useDesktop()
  const month = <MonthPicker view={view} onChange={setView} />

  return (
    <Screen title="Prélèvements" actions={desktop ? month : undefined}>
      <div className="debits">
        {!desktop && month}
        <Strip debits={debits} days={days} />
        <div className="debits-body">
          <div className="col" style={{ gap: 10, minWidth: 0 }}>
            {debits.length === 0 ? (
              <p className="muted">Rien ce mois-ci.</p>
            ) : (
              <table className="lines debit-table">
                <thead>
                  <tr>
                    <th scope="col">Jour</th>
                    <th scope="col">Libellé</th>
                    <th scope="col">Dossier</th>
                    <th scope="col">Montant</th>
                    <th scope="col">Reste après</th>
                  </tr>
                </thead>
                <tbody>
                  {debits.map((debit, index) => (
                    <tr key={index} onClick={() => edit(debit)}>
                      <td>{debit.day ?? '—'}</td>
                      <th scope="row">
                        <button type="button">{billName(debit.line.bill)}</button>
                      </th>
                      <td>{debit.line.folder.name || 'Sans titre'}</td>
                      <td className="num">{debit.amount > 0 ? '+' : ''}{fmtSigned(debit.amount)} €</td>
                      <td className="num">{fmtSigned(debit.after)} €</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <th scope="row" colSpan={2}>Fin de mois</th>
                    <td className="debit-folder" />
                    <td className="num">−{fmtAmount(data.expense)} €</td>
                    <td className="num">{fmtSigned(last)} €</td>
                  </tr>
                </tfoot>
              </table>
            )}
            <p className="small">Les budgets sans date sont déduits en fin de mois ; un revenu sans date compte dès le 1er.</p>
          </div>
          <PrelevementForm notebooks={stored} view={view} />
        </div>
      </div>

      {open && editing?.side && <LedgerSheet notebook={open} side={editing.side} onClose={() => setEditing(null)} />}
    </Screen>
  )
}

/** Une barre par jour du mois, haute quand quelque chose tombe. */
function Strip({ debits, days }: { debits: Debit[]; days: number }) {
  return (
    <div className="strip" aria-hidden="true">
      {Array.from({ length: days }, (_, i) => {
        const todays = debits.filter((d) => d.day === i + 1)
        const kind = todays.some((d) => d.amount < 0) ? 'out' : todays.length > 0 ? 'in' : undefined
        return (
          <span key={i} data-kind={kind} title={todays.map((d) => billName(d.line.bill)).join(', ') || undefined}>
            <i />
            {(i === 0 || (i + 1) % 5 === 0) && <small>{i + 1}</small>}
          </span>
        )
      })}
    </div>
  )
}
