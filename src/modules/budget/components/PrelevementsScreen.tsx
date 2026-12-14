import { useState } from 'react'
import { Link } from 'react-router'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { nextSort, sortBy, type Sort } from '../../../shared/lib/sort'
import { useDesktop } from '../../../shared/lib/useMediaQuery'
import { useConfirm } from '../../../shared/ui/ConfirmDialog'
import { Screen } from '../../../shared/ui/Screen'
import { SortHeader } from '../../../shared/ui/SortHeader'
import { useMonth } from '../../cra'
import { removeItems, setDay } from '../model/actions'
import { debitSchedule, daysInMonth, type Debit } from '../model/debits'
import type { LineRef } from '../model/lines'
import { overview } from '../model/overview'
import { transferNote } from '../model/transfers'
import { removalText } from '../model/tree'
import { folderPath, useEntityId, useEntityResolved, useEntityStored } from '../model/useEntity'
import { billName } from './billText'
import type { Editing } from './editing'
import { LineSheet } from './LineSheet'
import { ManageBar } from './ManageBar'
import { MonthPicker } from './MonthPicker'
import { PeerTag } from './PeerTag'
import { PrelevementForm } from './PrelevementForm'
import '../budget.css'

type Column = 'day' | 'label' | 'folder' | 'amount'

const debitValue = (debit: Debit, column: Column) =>
  column === 'day' ? debit.day : column === 'label' ? billName(debit.line.bill) : column === 'folder' ? debit.line.folder.name : debit.amount
const keyOf = ({ line }: Debit) => `${line.folder.id}:${line.index}`

/**
 * Prélèvements du mois, jour par jour. Une ligne s'ouvre dans son formulaire, son dossier dans son aperçu ;
 * les colonnes se trient (le reste après chaque ligne suit toujours l'ordre des jours). « Gérer » : cases à cocher,
 * jour commun ou suppression.
 */
export function PrelevementsScreen() {
  const [view, setView] = useMonth()
  const entity = useEntityId()
  const stored = useEntityStored()
  const data = overview(useEntityResolved(view))
  const days = daysInMonth(view)
  const debits = debitSchedule(data.lines, days)
  const [editing, setEditing] = useState<Editing>(null)
  const [sort, setSort] = useState<Sort<Column>>(null)
  const [managing, setManaging] = useState(false)
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const confirm = useConfirm()
  const open = editing ? stored.find((n) => n.id === editing.id) : undefined
  const edit = ({ line }: Debit) => setEditing({ id: line.folder.id, mode: 'line', index: line.index })
  const last = debits.at(-1)?.after ?? 0
  const desktop = useDesktop()
  const month = <MonthPicker view={view} onChange={setView} />
  const shown = sortBy(debits, sort, debitValue)
  const onSort = (column: Column) => setSort((current) => nextSort(current, column))

  const toggle = (key: string) =>
    setPicked((current) => {
      const next = new Set(current)
      if (!next.delete(key)) next.add(key)
      return next
    })
  const pickedRefs: LineRef[] = debits.filter((debit) => picked.has(keyOf(debit))).map(({ line }) => ({ folder: line.folder.id, index: line.index }))
  const allPicked = debits.length > 0 && pickedRefs.length === debits.length
  const remove = async () => {
    const ok = await confirm({ title: 'Supprimer la sélection ?', message: `Cette suppression efface ${removalText({ folders: 0, lines: pickedRefs.length })}.${transferNote(stored, pickedRefs)} Êtes-vous sûr ?`, confirmLabel: 'Supprimer', danger: true })
    if (!ok) return
    removeItems(pickedRefs, [])
    setPicked(new Set())
  }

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
              <>
                <div className="gauge-head">
                  <span className="gauge-tools">
                    <button
                      type="button"
                      className="badge"
                      aria-pressed={managing}
                      onClick={() => {
                        setManaging(!managing)
                        setPicked(new Set())
                      }}
                    >
                      {managing ? 'Terminer' : 'Gérer'}
                    </button>
                  </span>
                </div>
                {managing && (
                  <ManageBar
                    count={pickedRefs.length}
                    lines={pickedRefs.length}
                    hint="Coche des prélèvements"
                    onDay={(day) => {
                      setDay(pickedRefs, day)
                      setPicked(new Set())
                    }}
                    onRemove={remove}
                  />
                )}
                <table className="lines debit-table" data-managing={managing || undefined}>
                  <thead>
                    <tr>
                      <SortHeader label="Jour" column="day" sort={sort} onSort={onSort} />
                      <th scope="col">
                        {managing ? (
                          <label className="line-name">
                            <input type="checkbox" className="pick" checked={allPicked} onChange={() => setPicked(new Set(allPicked ? [] : debits.map(keyOf)))} />
                            Tout
                          </label>
                        ) : (
                          <button type="button" className="sort-btn" onClick={() => onSort('label')}>
                            Libellé<span className="sort-mark" aria-hidden="true">{sort?.key === 'label' ? (sort.dir === 'asc' ? '↑' : '↓') : '↕'}</span>
                          </button>
                        )}
                      </th>
                      <SortHeader label="Dossier" column="folder" sort={sort} onSort={onSort} />
                      <SortHeader label="Montant" column="amount" sort={sort} onSort={onSort} />
                      <th scope="col">Reste après</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shown.map((debit) => {
                      const key = keyOf(debit)
                      const activate = () => (managing ? toggle(key) : edit(debit))
                      return (
                        <tr key={key} tabIndex={0} onClick={activate} onKeyDown={(event) => event.key === 'Enter' && event.target === event.currentTarget && activate()}>
                          <td>{debit.day ?? '—'}</td>
                          <th scope="row">
                            <span className="line-name">
                              {managing && (
                                <input
                                  type="checkbox"
                                  className="pick"
                                  aria-label={`Sélectionner ${billName(debit.line.bill)}`}
                                  checked={picked.has(key)}
                                  onClick={(event) => event.stopPropagation()}
                                  onChange={() => toggle(key)}
                                />
                              )}
                              {billName(debit.line.bill)}
                              {debit.line.bill.linked && <span className="tag">Crédit</span>}
                              {debit.line.bill.transfer && <PeerTag bill={debit.line.bill} />}
                            </span>
                          </th>
                          <td>
                            <Link to={folderPath(entity, debit.line.folder.id)} className="chip" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
                              {debit.line.folder.name || 'Sans titre'}
                            </Link>
                          </td>
                          <td className="num">{debit.amount > 0 ? '+' : ''}{fmtSigned(debit.amount)} €</td>
                          <td className="num">{fmtSigned(debit.after)} €</td>
                        </tr>
                      )
                    })}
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
              </>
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
