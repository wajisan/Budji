import { useState, type KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { useDesktop } from '../../../shared/lib/useMediaQuery'
import { ChevronDown, ChevronRight, FolderIcon, PencilIcon, PlusIcon } from '../../../shared/ui/Icons'
import { Logo } from '../../../shared/ui/Logo'
import { Screen } from '../../../shared/ui/Screen'
import { Switch } from '../../../shared/ui/Switch'
import { useMediaQuery } from '../../../shared/lib/useMediaQuery'
import { useMonth, type MonthView } from '../../cra'
import { addNotebook, toggleCounted } from '../model/actions'
import { automaticTotal, daysInMonth, debitSchedule, nextDebit, type Debit } from '../model/debits'
import { overview, type OverviewLine, type OverviewRow } from '../model/overview'
import { folderPath, useEntityId, useEntityResolved, useEntityStored } from '../model/useEntity'
import { billName, dailyDetail } from './billText'
import { dragLine, useDropTarget } from './drag'
import type { Editing } from './editing'
import { LineSheet } from './LineSheet'
import { MonthPicker } from './MonthPicker'
import { NotebookSheet } from './NotebookSheet'
import { OverviewSummary } from './Overview'
import { QuickAdd } from './QuickAdd'
import '../budget.css'

/**
 * Aperçu du mois d'un dossier (`?dossier=`, la racine de l'entité par défaut) : un seul tableau avec ses lignes, une
 * saisie directe, puis une ligne par sous-dossier, repliée de base, qui ouvre l'aperçu de ce sous-dossier.
 */
export function ApercuScreen() {
  const desktop = useDesktop()
  const entity = useEntityId()
  const navigate = useNavigate()
  const { pathname, search } = useLocation()
  const [params] = useSearchParams()
  const [view, setView] = useMonth()
  const stored = useEntityStored()
  const shown = useEntityResolved(view)
  const [editing, setEditing] = useState<Editing>(null)
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set())
  const [adding, setAdding] = useState<string | null>(null)
  const narrow = useMediaQuery('(max-width: 640px)')
  const drop = useDropTarget()
  const folder = shown.find((n) => n.id === params.get('dossier')) ?? shown[0]
  if (!folder) return null

  const data = overview(shown, folder.id)
  const debits = debitSchedule(data.lines, daysInMonth(view))
  const open = editing ? stored.find((n) => n.id === editing.id) : undefined
  const root = folder.parentId === undefined
  const here = pathname + search

  const openLine = ({ folder: owner, index, bill }: OverviewLine) => {
    if (bill.linked?.name) navigate(`/e/${entity}/credits/${bill.linked.id}`, { state: { back: here } })
    else setEditing({ id: owner.id, mode: 'line', index })
  }
  const toggle = (id: string) =>
    setUnfolded((previous) => {
      const next = new Set(previous)
      if (!next.delete(id)) next.add(id)
      return next
    })
  const [own, ...subfolders] = data.tables
  // Colonnes affichées : une saisie ne doit pas en créer d'autres sur un écran étroit.
  const columns = narrow ? 2 : 4
  const quickAdd = (id: string, name: string, autoFocus?: boolean) => (
    <tr className="quick-row" onClick={(event) => event.stopPropagation()}>
      <td colSpan={columns}>
        <QuickAdd
          folder={id}
          name={name || 'Sans titre'}
          autoFocus={autoFocus}
          onDaily={() => setEditing({ id, mode: 'line', add: 'day' })}
          loanTo={`/e/${entity}/credits/nouveau?dossier=${id}`}
        />
      </td>
    </tr>
  )

  return (
    <Screen
      title={folder.name || 'Sans titre'}
      back={root ? undefined : folderPath(entity, folder.parentId!)}
      lead={root && !desktop ? <Link to="/" aria-label="Changer d'entité"><Logo /></Link> : undefined}
      actions={desktop ? <MonthPicker view={view} onChange={setView} /> : undefined}
    >
      <div className="apercu">
        {!desktop && <MonthPicker view={view} onChange={setView} />}
        <div className="folder-head">
          <span className="label">Aperçu du mois</span>
          {!root && <Switch label="Compté" checked={folder.countMe} onChange={() => toggleCounted(folder.id)} />}
          <button type="button" className="link-btn" onClick={() => setEditing({ id: folder.id, mode: 'folder' })}>
            <PencilIcon size={16} /> Modifier
          </button>
        </div>

        <OverviewSummary data={data} automatic={automaticTotal(debits)} next={<NextDebit debit={nextDebit(debits, view)} view={view} />} />

        <div className="col" style={{ gap: 12 }}>
          <table className="lines">
            <thead>
              <tr>
                <th scope="col">Nom</th>
                <th scope="col" className="opt">Détail</th>
                <th scope="col" className="opt">Le</th>
                <th scope="col">Montant</th>
              </tr>
            </thead>
            <tbody>
              {own.rows.map((row, index) => (
                <Row key={index} row={row} onOpen={openLine} />
              ))}
              {quickAdd(folder.id, folder.name)}
            </tbody>
            {subfolders.map((table) => {
              const { id, countMe } = table.folder
              const name = table.folder.name || 'Sans titre'
              const open = unfolded.has(id) || adding === id
              const openFolder = () => navigate(folderPath(entity, id))
              return (
                // Tout le groupe ouvre le sous-dossier : ses lignes ne se cliquent pas.
                <tbody key={id} className="group" data-excluded={!countMe || undefined} onClick={openFolder} {...drop(id)}>
                  <tr className="group-row">
                    <th scope="row" colSpan={columns - 1}>
                      <span className="line-name">
                        <button
                          type="button"
                          className="row-btn"
                          aria-expanded={open}
                          aria-label={`Lignes de ${name}`}
                          onClick={(event) => {
                            event.stopPropagation()
                            if (open) setAdding(null)
                            if (open === unfolded.has(id)) toggle(id)
                          }}
                        >
                          {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        </button>
                        <FolderIcon size={16} />
                        <button type="button" className="title-link">{name}</button>
                        <button
                          type="button"
                          className="row-btn"
                          aria-label={`Ajouter une ligne dans ${name}`}
                          onClick={(event) => {
                            event.stopPropagation()
                            setAdding(id)
                          }}
                        >
                          <PlusIcon size={16} />
                        </button>
                      </span>
                    </th>
                    <td className="num">{fmtSigned(table.total)} €</td>
                  </tr>
                  {open && table.rows.map((row, index) => <Row key={index} row={row} nested drop={drop} />)}
                  {adding === id && quickAdd(id, name, true)}
                </tbody>
              )
            })}
          </table>
          <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setEditing({ id: addNotebook(folder.id).id, mode: 'folder' })}>
            <PlusIcon size={16} /> Ajouter un dossier
          </button>
        </div>
      </div>

      {open && editing?.mode === 'line' && <LineSheet notebook={open} index={editing.index} add={editing.add} onClose={() => setEditing(null)} />}
      {open && editing?.mode === 'folder' && <NotebookSheet notebook={open} onClose={() => setEditing(null)} />}
    </Screen>
  )
}

type RowProps = {
  row: OverviewRow
  /** Absent : ligne en lecture seule (dans un sous-dossier). */
  onOpen?: (line: OverviewLine) => void
  nested?: boolean
  /** Un sous-sous-dossier affiché accepte aussi une ligne. */
  drop?: ReturnType<typeof useDropTarget>
}

function Row({ row, onOpen, nested, drop }: RowProps) {
  return (
    <tr
      className={nested ? 'nested' : undefined}
      data-excluded={(row.folder && !row.folder.countMe) || undefined}
      {...(row.folder ? drop?.(row.folder.id) : undefined)}
      {...(onOpen && row.line
        ? {
            tabIndex: 0,
            onClick: () => onOpen(row.line),
            onKeyDown: (event: KeyboardEvent) => event.key === 'Enter' && onOpen(row.line),
            ...dragLine({ folder: row.line.folder.id, index: row.line.index }),
          }
        : undefined)}
    >
      <th scope="row">
        <span className="line-name">
          {row.folder && <FolderIcon size={16} />}
          {row.folder ? row.folder.name || 'Sans titre' : billName(row.line.bill)}
          {row.line?.bill.linked && <span className="tag">Crédit</span>}
        </span>
      </th>
      <td className="opt">{detail(row)}</td>
      <td className="opt">{row.line?.bill.day ? `${row.line.bill.day} du mois` : '—'}</td>
      <td className="num">{fmtSigned(row.folder ? row.total : row.line.amount)} €</td>
    </tr>
  )
}

function detail(row: OverviewRow): string {
  if (row.folder) return ''
  const { bill, amount } = row.line
  if (bill.daily) return dailyDetail(bill.daily)
  if (bill.linked) return !bill.linked.name ? 'Crédit supprimé' : amount === 0 ? 'Rien ce mois-ci' : 'Mensualité'
  return ''
}

function NextDebit({ debit, view }: { debit: Debit | undefined; view: MonthView }) {
  const entity = useEntityId()
  if (!debit) return null
  return (
    <Link to={`/e/${entity}/prelevements`} className="figure">
      <span className="label">Prochain prélèvement</span>
      <b>{`Le ${debit.day} ${SHORT_MONTH.format(new Date(view.year, view.month, 1))}`}</b>
      <span className="small">{billName(debit.line.bill)} · {fmtAmount(-debit.amount)} €</span>
    </Link>
  )
}

const SHORT_MONTH = new Intl.DateTimeFormat('fr-FR', { month: 'short' })
