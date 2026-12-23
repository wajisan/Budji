import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { fmtSigned } from '../../../shared/lib/format'
import { nextSort, sortBy, type Sort } from '../../../shared/lib/sort'
import { useConfirm } from '../../../shared/ui/ConfirmDialog'
import { ChevronDown, ChevronRight, FolderIcon } from '../../../shared/ui/Icons'
import { Screen } from '../../../shared/ui/Screen'
import { Segmented } from '../../../shared/ui/Segmented'
import { SortHeader } from '../../../shared/ui/SortHeader'
import { fromKey, monthPrefix, useMonth, type DateKey, type MonthView } from '../../cra'
import { removeItems, setDay } from '../model/actions'
import { barScale, dayTotals, groupDebits, todayIn, upcoming, withCarried, type Debit, type DebitGroup } from '../model/debits'
import type { LineRef } from '../model/lines'
import { transferNote } from '../model/transfers'
import { removalText } from '../model/tree'
import { folderPath, useEntityId, useEntityStored } from '../model/useEntity'
import { useSchedules } from '../model/useSchedules'
import { billName } from './billText'
import type { Editing } from './editing'
import { LineSheet } from './LineSheet'
import { ManageBar } from './ManageBar'
import { PeerTag } from './PeerTag'
import '../budget.css'

type Column = 'day' | 'label' | 'folder' | 'amount'

const groupName = ({ debits }: DebitGroup) => (debits.length > 1 ? debits[0].line.folder.name || 'Sans titre' : billName(debits[0].line.bill))
const groupValue = (group: DebitGroup, column: Column) =>
  column === 'day' ? group.date : column === 'label' ? groupName(group) : column === 'folder' ? group.debits[0].line.folder.name : group.amount

/** Ligne désignée par son dossier et sa position : elle peut apparaître à deux dates, un mois chevauchant l'autre. */
const keyOf = ({ line }: Debit) => `${line.folder.id}:${line.index}`
const datedKey = (debit: Debit) => `${debit.date ?? ''}:${keyOf(debit)}`

const WEEKDAY = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' })
const OTHER_MONTH = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
/** « lun. 14 », ou « 4 janv. » hors du mois affiché. */
const dayText = (date: DateKey | undefined, view: MonthView) => (date ? (date.startsWith(monthPrefix(view)) ? WEEKDAY : OTHER_MONTH).format(fromKey(date)) : '—')

/**
 * Prélèvements à venir, à leur date réelle (un jour chômé repousse au jour ouvré suivant), ou tout le mois. Les lignes
 * d'un dossier qui passent le même jour n'en font qu'une, à son nom, qui se déplie. Une ligne s'ouvre dans son
 * formulaire, son dossier dans son aperçu ; les colonnes se trient (le reste après chaque ligne suit toujours l'ordre
 * des jours). « Gérer » : toutes les lignes, une à une, avec des cases : jour commun ou suppression.
 */
export function PrelevementsScreen() {
  // Le mois est celui du calendrier des jours travaillés.
  const [view] = useMonth()
  const entity = useEntityId()
  const stored = useEntityStored()
  const schedules = useSchedules(view)
  const today = todayIn(view)
  const past = today === Infinity
  const [scope, setScope] = useState<'next' | 'month'>('next')
  // Un mois passé n'a plus rien à venir : il se lit en entier.
  const whole = past || scope === 'month'
  const debits = whole ? schedules.current : upcoming(schedules, view)
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set())
  const [editing, setEditing] = useState<Editing>(null)
  const [sort, setSort] = useState<Sort<Column>>(null)
  const [managing, setManaging] = useState(false)
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set())
  const confirm = useConfirm()
  const open = editing ? stored.find((n) => n.id === editing.id) : undefined
  const edit = ({ line }: Debit) => setEditing({ id: line.folder.id, mode: 'line', index: line.index })
  const expense = debits.reduce((sum, debit) => sum + Math.max(0, -debit.amount), 0)
  const last = debits.findLast((debit) => debit.after !== undefined)?.after
  const groups = managing ? debits.map((debit): DebitGroup => ({ date: debit.date, debits: [debit], amount: debit.amount, after: debit.after })) : groupDebits(debits)
  const shown = sortBy(groups, sort, groupValue)
  const onSort = (column: Column) => setSort((current) => nextSort(current, column))

  const toggle = (key: string) =>
    setPicked((current) => {
      const next = new Set(current)
      if (!next.delete(key)) next.add(key)
      return next
    })
  const lines = new Map(debits.map((debit): [string, LineRef] => [keyOf(debit), { folder: debit.line.folder.id, index: debit.line.index }]))
  const pickedRefs = [...lines].filter(([key]) => picked.has(key)).map(([, ref]) => ref)
  const allPicked = lines.size > 0 && pickedRefs.length === lines.size
  const unfold = (key: string) =>
    setUnfolded((current) => {
      const next = new Set(current)
      if (!next.delete(key)) next.add(key)
      return next
    })
  const remove = async () => {
    const ok = await confirm({ title: 'Supprimer la sélection ?', message: `Cette suppression efface ${removalText({ folders: 0, lines: pickedRefs.length })}.${transferNote(stored, pickedRefs)} Êtes-vous sûr ?`, confirmLabel: 'Supprimer', danger: true })
    if (!ok) return
    removeItems(pickedRefs, [])
    setPicked(new Set())
  }

  const row = (debit: Debit, nested = false) => {
    const key = keyOf(debit)
    const activate = () => (managing ? toggle(key) : edit(debit))
    return (
      <Row key={datedKey(debit)} onActivate={activate} nested={nested}>
        <td>{nested ? '' : dayText(debit.date, view)}</td>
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
            <span className="line-text">
            <span className="line-label">{billName(debit.line.bill)}</span>
            {debit.line.bill.linked && <span className="tag">Crédit</span>}
            {debit.line.bill.transfer && <PeerTag bill={debit.line.bill} />}
            {debit.planned !== undefined && <span className="small opt">prévu le {debit.planned}</span>}
            {!nested && <span className="line-sub">{[debit.line.folder.name || 'Sans titre', debit.planned !== undefined && `prévu le ${debit.planned}`].filter(Boolean).join(' · ')}</span>}
            </span>
          </span>
        </th>
        <td>{!nested && <FolderChip entity={entity} debit={debit} />}</td>
        <td className="num">{debit.amount > 0 ? '+' : ''}{fmtSigned(debit.amount)} €{!nested && <Left after={debit.after} />}</td>
        <td className="num">{nested ? '' : afterText(debit.after)}</td>
      </Row>
    )
  }

  return (
    <Screen title="Prélèvements">
      <div className="debits">
        <Strip debits={withCarried(schedules, view)} view={view} today={today} />
        <div className="debits-body">
          <div className="col" style={{ gap: 10, minWidth: 0 }}>
            <div className="gauge-head">
              {!past && (
                <Segmented
                  label="Prélèvements affichés"
                  value={scope}
                  options={[{ value: 'next', label: 'Prochains' }, { value: 'month', label: 'Tout le mois' }]}
                  onChange={(next) => {
                    setScope(next)
                    setPicked(new Set())
                  }}
                />
              )}
              {debits.length > 0 && (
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
              )}
            </div>
            {debits.length === 0 ? (
              <p className="muted">{whole ? 'Rien ce mois-ci.' : 'Plus rien à venir ce mois-ci.'}</p>
            ) : (
              <>
                {managing && (
                  <ManageBar
                    count={pickedRefs.length}
                    lines={pickedRefs.length}
                    hint="Cochez des prélèvements"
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
                      <th scope="col" aria-sort={!managing && sort?.key === 'label' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
                        {managing ? (
                          <label className="line-name">
                            <input type="checkbox" className="pick" checked={allPicked} onChange={() => setPicked(new Set(allPicked ? [] : lines.keys()))} />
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
                    {shown.map((group) => {
                      const [first] = group.debits
                      if (group.debits.length === 1) return row(first)
                      const key = `${group.date}:${first.line.folder.id}`
                      const isOpen = unfolded.has(key)
                      return [
                        <Row key={key} onActivate={() => unfold(key)} expanded={isOpen}>
                          <td>{dayText(group.date, view)}</td>
                          <th scope="row">
                            <span className="line-name">
                              {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                              <span className="opt icon"><FolderIcon size={16} /></span>
                              <span className="line-text">
                                <span className="line-label">{groupName(group)}</span>
                                <span className="tag opt">{group.debits.length}</span>
                                <span className="line-sub">{group.debits.length} lignes</span>
                              </span>
                            </span>
                          </th>
                          <td><FolderChip entity={entity} debit={first} /></td>
                          <td className="num">{group.amount > 0 ? '+' : ''}{fmtSigned(group.amount)} €<Left after={group.after} /></td>
                          <td className="num">{afterText(group.after)}</td>
                        </Row>,
                        ...(isOpen ? group.debits.map((debit) => row(debit, true)) : []),
                      ]
                    })}
                  </tbody>
                  <tfoot>
                    <tr>
                      <th scope="row" colSpan={2}>{whole ? 'Dépenses du mois' : 'Dépenses à venir'}</th>
                      <td className="debit-folder" />
                      <td className="num">{fmtSigned(-expense)} €<Left after={last} /></td>
                      <td className="num">{afterText(last)}</td>
                    </tr>
                  </tfoot>
                </table>
              </>
            )}
            <p className="small">
              Un week-end ou un jour férié repousse au premier jour ouvré.{' '}
              {whole ? 'Les budgets sans date sont déduits en fin de mois ; un revenu sans date compte dès le 1er.' : 'Les lignes sans date sont dans « Tout le mois ».'}
            </p>
          </div>
        </div>
      </div>

      {open && editing?.mode === 'line' && <LineSheet notebook={open} index={editing.index} onClose={() => setEditing(null)} />}
    </Screen>
  )
}

const afterText = (after: number | undefined) => (after === undefined ? '—' : `${fmtSigned(after)} €`)

/** Sur mobile, le reste passe sous le montant au lieu d'avoir sa colonne. */
const Left = ({ after }: { after: number | undefined }) => (after === undefined ? null : <span className="line-sub">reste {fmtSigned(after)} €</span>)

/** Ligne de tableau cliquable, au clavier aussi ; `expanded` pour un groupe qui se déplie. */
function Row({ onActivate, nested, expanded, children }: { onActivate: () => void; nested?: boolean; expanded?: boolean; children: ReactNode }) {
  return (
    <tr
      className={nested ? 'nested-debit' : undefined}
      tabIndex={0}
      aria-expanded={expanded}
      onClick={onActivate}
      onKeyDown={(event) => event.key === 'Enter' && event.target === event.currentTarget && onActivate()}
    >
      {children}
    </tr>
  )
}

/** Dossier d'une ligne : ouvre son aperçu. */
function FolderChip({ entity, debit }: { entity: string; debit: Debit }) {
  const { folder } = debit.line
  return (
    <Link to={folderPath(entity, folder.id)} className="chip" onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
      {folder.name || 'Sans titre'}
    </Link>
  )
}

/** Hauteur d'une jauge, en px : un peu plus haute les jours qui pèsent, sans écraser les autres. */
const barHeight = (amount: number, max: number) => (amount > 0 ? Math.round(8 + 18 * barScale(amount, max)) : 0)

/**
 * Une colonne par jour du mois : les revenus montent au-dessus de l'axe, les dépenses descendent dessous, d'autant
 * plus hauts que le jour pèse. Un point marque aujourd'hui ; les jours passés sont estompés.
 */
function Strip({ debits, view, today }: { debits: Debit[]; view: MonthView; today: number }) {
  const totals = dayTotals(debits, view)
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
        {today >= 1 && today <= totals.length && <span><i className="now" /> Aujourd’hui</span>}
      </p>
    </div>
  )
}
