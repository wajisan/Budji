import { useState } from 'react'
import { Link } from 'react-router'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { nextSort, sortBy, type Sort } from '../../../shared/lib/sort'
import { useConfirm } from '../../../shared/ui/ConfirmDialog'
import { Screen } from '../../../shared/ui/Screen'
import { SortHeader } from '../../../shared/ui/SortHeader'
import { useMonth } from '../../cra'
import { removeItems, setDay } from '../model/actions'
import { barScale, dayTotals, debitSchedule, daysInMonth, todayIn, type Debit } from '../model/debits'
import type { LineRef } from '../model/lines'
import { overview } from '../model/overview'
import { transferNote } from '../model/transfers'
import { removalText } from '../model/tree'
import { folderPath, useEntityId, useEntityResolved, useEntityStored } from '../model/useEntity'
import { billName } from './billText'
import type { Editing } from './editing'
import { LineSheet } from './LineSheet'
import { ManageBar } from './ManageBar'
import { PeerTag } from './PeerTag'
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
  // Le mois est celui du calendrier des jours travaillés.
  const [view] = useMonth()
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
    <Screen title="Prélèvements">
      <div className="debits">
        <Strip debits={debits} days={days} today={todayIn(view)} />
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
        </div>
      </div>

      {open && editing?.mode === 'line' && <LineSheet notebook={open} index={editing.index} onClose={() => setEditing(null)} />}
    </Screen>
  )
}

/** Hauteur d'une jauge, en px : un peu plus haute les jours qui pèsent, sans écraser les autres. */
const barHeight = (amount: number, max: number) => (amount > 0 ? Math.round(8 + 18 * barScale(amount, max)) : 0)

/**
 * Une colonne par jour du mois : les revenus montent au-dessus de l'axe, les dépenses descendent dessous, d'autant
 * plus hauts que le jour pèse. Un point marque aujourd'hui ; les jours passés sont estompés.
 */
function Strip({ debits, days, today }: { debits: Debit[]; days: number; today: number }) {
  const totals = dayTotals(debits, days)
  const maxIn = Math.max(0, ...totals.map((t) => t.income))
  const maxOut = Math.max(0, ...totals.map((t) => t.expense))
  return (
    <div className="strip-wrap">
      <div className="strip" aria-hidden="true">
        {totals.map((total, i) => {
          const day = i + 1
          const title = total.debits.map((d) => `${billName(d.line.bill)} ${d.amount > 0 ? '+' : ''}${fmtSigned(d.amount)} €`).join('\n')
          return (
            <span key={day} data-past={day < today || undefined} data-today={day === today || undefined} title={title ? `Le ${day}\n${title}` : undefined}>
              <i className="in" style={{ height: barHeight(total.income, maxIn) }} />
              <b className="axis" />
              <i className="out" style={{ height: barHeight(total.expense, maxOut) }} />
              {(day === today || ((day === 1 || day % 5 === 0) && Math.abs(day - today) > 1)) && <small>{day}</small>}
            </span>
          )
        })}
      </div>
      <p className="strip-legend">
        <span><i className="in" /> Revenus</span>
        <span><i className="out" /> Dépenses</span>
        {today >= 1 && today <= days && <span><i className="now" /> Aujourd’hui</span>}
      </p>
    </div>
  )
}
