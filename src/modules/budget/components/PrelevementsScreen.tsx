import { useState } from 'react'
import { useNavigate } from 'react-router'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { useDesktop } from '../../../shared/lib/useMediaQuery'
import { Screen } from '../../../shared/ui/Screen'
import { useMonth } from '../../cra'
import { debitSchedule, daysInMonth, type Debit } from '../model/debits'
import { overview } from '../model/overview'
import { useEntityId, useEntityResolved, useEntityStored } from '../model/useEntity'
import { billName } from './billText'
import type { Editing } from './editing'
import { LineSheet } from './LineSheet'
import { MonthPicker } from './MonthPicker'
import { PrelevementForm } from './PrelevementForm'
import '../budget.css'

export function PrelevementsScreen() {
  const [view, setView] = useMonth()
  const entity = useEntityId()
  const stored = useEntityStored()
  const data = overview(useEntityResolved(view))
  const days = daysInMonth(view)
  const debits = debitSchedule(data.lines, days)
  const [editing, setEditing] = useState<Editing>(null)
  const open = editing ? stored.find((n) => n.id === editing.id) : undefined
  const navigate = useNavigate()
  const edit = ({ line }: Debit) =>
    line.bill.linked?.name
      ? navigate(`/e/${entity}/credits/${line.bill.linked.id}`, { state: { back: `/e/${entity}/prelevements` } })
      : setEditing({ id: line.folder.id, mode: 'line', index: line.index })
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
                    <tr key={index} tabIndex={0} onClick={() => edit(debit)} onKeyDown={(event) => event.key === 'Enter' && edit(debit)}>
                      <td>{debit.day ?? '—'}</td>
                      <th scope="row">
                        <span className="line-name">
                          {billName(debit.line.bill)}
                          {debit.line.bill.linked && <span className="tag">Crédit</span>}
                        </span>
                      </th>
                      <td>
                        <span className="chip">{debit.line.folder.name || 'Sans titre'}</span>
                      </td>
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
          <PrelevementForm notebooks={stored} />
        </div>
      </div>

      {open && editing?.mode === 'line' && <LineSheet notebook={open} index={editing.index} onClose={() => setEditing(null)} />}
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
