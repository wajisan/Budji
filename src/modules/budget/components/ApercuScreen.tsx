import { useState, type KeyboardEvent } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { useDesktop } from '../../../shared/lib/useMediaQuery'
import { ChevronDown, ChevronRight, PencilIcon } from '../../../shared/ui/Icons'
import { Logo } from '../../../shared/ui/Logo'
import { Screen } from '../../../shared/ui/Screen'
import { useMonth, type MonthView } from '../../cra'
import { addNotebook, toggleCounted } from '../model/actions'
import { automaticTotal, daysInMonth, debitSchedule, nextDebit, type Debit } from '../model/debits'
import { overview, type OverviewLine, type OverviewRow, type OverviewTable } from '../model/overview'
import { folderPath, useEntityId, useEntityResolved, useEntityStored } from '../model/useEntity'
import { AddMenu, type AddChoice } from './AddMenu'
import { billName, dailyDetail } from './billText'
import { dragLine, useDropTarget } from './drag'
import type { Editing } from './editing'
import { LineSheet } from './LineSheet'
import { MonthPicker } from './MonthPicker'
import { NotebookSheet } from './NotebookSheet'
import { OverviewSummary } from './Overview'
import '../budget.css'

/**
 * Aperçu du mois d'un dossier (`?dossier=`, la racine de l'entité par défaut) : ses lignes, puis un tableau par
 * sous-dossier, replié de base, qui ouvre l'aperçu de ce sous-dossier.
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
  const drop = useDropTarget()
  const folder = shown.find((n) => n.id === params.get('dossier')) ?? shown[0]
  if (!folder) return null

  const data = overview(shown, folder.id)
  const debits = debitSchedule(data.lines, daysInMonth(view))
  const open = editing ? stored.find((n) => n.id === editing.id) : undefined
  const root = folder.parentId === undefined
  const here = pathname + search

  const add = (choice: AddChoice) => {
    if (choice === 'folder') setEditing({ id: addNotebook(folder.id).id, mode: 'folder' })
    else setEditing({ id: folder.id, mode: 'line', add: choice })
  }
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

  return (
    <Screen
      title={folder.name || 'Sans titre'}
      back={root ? undefined : folderPath(entity, folder.parentId!)}
      lead={root && !desktop ? <Link to="/" aria-label="Changer d'entité"><Logo /></Link> : undefined}
      actions={
        <>
          {desktop && <MonthPicker view={view} onChange={setView} />}
          <AddMenu onAdd={add} loanTo={`/e/${entity}/credits/nouveau?dossier=${folder.id}`} />
        </>
      }
    >
      <div className="apercu">
        {!desktop && <MonthPicker view={view} onChange={setView} />}
        <div className="folder-head">
          <span className="label">Aperçu du mois</span>
          {!root && (
            <button type="button" className="badge" aria-pressed={folder.countMe} onClick={() => toggleCounted(folder.id)}>
              {folder.countMe ? 'Compté' : 'Exclu'}
            </button>
          )}
          <button type="button" className="link-btn" onClick={() => setEditing({ id: folder.id, mode: 'folder' })}>
            <PencilIcon size={16} /> Modifier
          </button>
        </div>

        <OverviewSummary data={data} automatic={automaticTotal(debits)} next={<NextDebit debit={nextDebit(debits, view)} view={view} />} />

        {own.rows.length > 0 ? (
          <LinesTable rows={own.rows} label={`Lignes de ${folder.name || 'Sans titre'}`} onOpen={openLine} />
        ) : (
          subfolders.length === 0 && <p className="muted">Aucune ligne : ajoute une dépense, un revenu ou un crédit avec +.</p>
        )}

        {subfolders.map((table) => (
          <SubfolderTable
            key={table.folder.id}
            table={table}
            open={unfolded.has(table.folder.id)}
            drop={drop}
            onToggle={() => toggle(table.folder.id)}
            onOpen={() => navigate(folderPath(entity, table.folder.id))}
          />
        ))}

        {data.excluded.length > 0 && (
          <p className="small">Exclus du total : {data.excluded.map((f) => f.name || 'Sans titre').join(', ')}.</p>
        )}
      </div>

      {open && editing?.mode === 'line' && <LineSheet notebook={open} index={editing.index} add={editing.add} onClose={() => setEditing(null)} />}
      {open && editing?.mode === 'folder' && <NotebookSheet notebook={open} onClose={() => setEditing(null)} />}
    </Screen>
  )
}

type SubfolderProps = {
  table: OverviewTable
  open: boolean
  drop: ReturnType<typeof useDropTarget>
  onToggle: () => void
  onOpen: () => void
}

/** Un sous-dossier : tout le bloc ouvre son aperçu, ses lignes ne se cliquent pas. */
function SubfolderTable({ table, open, drop, onToggle, onOpen }: SubfolderProps) {
  const name = table.folder.name || 'Sans titre'
  return (
    <section className="subfolder" aria-label={name} onClick={onOpen} {...drop(table.folder.id)}>
      <div className="subfolder-head">
        <button
          type="button"
          className="icon-btn"
          aria-expanded={open}
          aria-label={`Lignes de ${name}`}
          onClick={(event) => {
            event.stopPropagation()
            onToggle()
          }}
        >
          {open ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
        </button>
        <h2>
          <button type="button" className="title-link">{name}</button>
        </h2>
        {!table.folder.countMe && <span className="tag">Exclu</span>}
        <b className="num">{fmtSigned(table.total)} €</b>
      </div>
      {open && (table.rows.length === 0 ? <p className="muted">Dossier vide.</p> : <LinesTable rows={table.rows} label={`Lignes de ${name}`} drop={drop} />)}
    </section>
  )
}

type LinesProps = {
  rows: OverviewRow[]
  label: string
  /** Absent : lignes en lecture seule (dans un sous-dossier). */
  onOpen?: (line: OverviewLine) => void
  /** Les sous-sous-dossiers affichés acceptent aussi une ligne. */
  drop?: ReturnType<typeof useDropTarget>
}

function LinesTable({ rows, label, onOpen, drop }: LinesProps) {
  return (
    <table className={onOpen ? 'lines editable' : 'lines'} aria-label={label}>
      <thead>
        <tr>
          <th scope="col">Nom</th>
          <th scope="col" className="opt">Détail</th>
          <th scope="col" className="opt">Le</th>
          <th scope="col">Montant</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, index) => (
          <tr
            key={index}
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
                {row.folder ? row.folder.name || 'Sans titre' : billName(row.line.bill)}
                {row.folder && <span className="tag">Dossier</span>}
                {row.line?.bill.linked && <span className="tag">Crédit</span>}
              </span>
            </th>
            <td className="opt">{detail(row)}</td>
            <td className="opt">{row.line?.bill.day ? `${row.line.bill.day} du mois` : '—'}</td>
            <td className="num">{fmtSigned(row.folder ? row.total : row.line.amount)} €</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function detail(row: OverviewRow): string {
  if (row.folder) return row.folder.countMe ? 'Sous-dossier' : 'Sous-dossier, exclu'
  const { bill, amount } = row.line
  if (bill.daily) return dailyDetail(bill.daily)
  if (bill.linked) return !bill.linked.name ? 'Crédit supprimé' : amount === 0 ? 'Rien ce mois-ci' : 'Mensualité'
  return amount >= 0 ? 'Revenu' : 'Dépense'
}

function NextDebit({ debit, view }: { debit: Debit | undefined; view: MonthView }) {
  const entity = useEntityId()
  return (
    <Link to={`/e/${entity}/prelevements`} className="figure">
      <span className="label">Prochain prélèvement</span>
      <b>{debit ? `Le ${debit.day} ${SHORT_MONTH.format(new Date(view.year, view.month, 1))}` : '—'}</b>
      <span className="small">{debit ? `${billName(debit.line.bill)} · ${fmtAmount(-debit.amount)} €` : 'Aucun prélèvement daté à venir'}</span>
    </Link>
  )
}

const SHORT_MONTH = new Intl.DateTimeFormat('fr-FR', { month: 'short' })
