import { useState } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { useDesktop } from '../../../shared/lib/useMediaQuery'
import { PencilIcon } from '../../../shared/ui/Icons'
import { Logo } from '../../../shared/ui/Logo'
import { Screen } from '../../../shared/ui/Screen'
import { useMonth, type MonthView } from '../../cra'
import { addNotebook, toggleCounted } from '../model/actions'
import { automaticTotal, daysInMonth, debitSchedule, nextDebit, type Debit } from '../model/debits'
import { overview, type OverviewRow, type OverviewTable } from '../model/overview'
import { folderPath, useEntityId, useEntityResolved, useEntityStored } from '../model/useEntity'
import { AddMenu, type AddChoice } from './AddMenu'
import { billName, dailyDetail } from './billText'
import type { Editing } from './editing'
import { LedgerSheet } from './LedgerSheet'
import { MonthPicker } from './MonthPicker'
import { NotebookSheet } from './NotebookSheet'
import { OverviewSummary } from './Overview'
import '../budget.css'

/** Aperçu du mois d'un dossier (`?dossier=`, la racine de l'entité par défaut) : ses lignes, puis un tableau par sous-dossier. */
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
  const folder = shown.find((n) => n.id === params.get('dossier')) ?? shown[0]
  if (!folder) return null

  const data = overview(shown, folder.id)
  const debits = debitSchedule(data.lines, daysInMonth(view))
  const open = editing ? stored.find((n) => n.id === editing.id) : undefined
  const root = folder.parentId === undefined
  const here = pathname + search

  const add = (choice: AddChoice) => {
    if (choice === 'folder') setEditing({ id: addNotebook(folder.id).id, mode: 'folder' })
    else setEditing({ id: folder.id, mode: 'lines', add: choice })
  }
  const openRow = (row: OverviewRow) => {
    if (row.folder) navigate(folderPath(entity, row.folder.id))
    else if (row.line.bill.linked?.name) navigate(`/e/${entity}/credits/${row.line.bill.linked.id}`, { state: { back: here } })
    else setEditing({ id: row.line.folder.id, mode: 'lines' })
  }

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

        {data.tables.map((table, index) => (
          <LinesTable
            key={table.folder.id}
            table={table}
            own={index === 0}
            empty={data.tables.length === 1}
            onOpen={openRow}
            onTitle={() => navigate(folderPath(entity, table.folder.id))}
          />
        ))}

        {data.excluded.length > 0 && (
          <p className="small">Exclus du total : {data.excluded.map((f) => f.name || 'Sans titre').join(', ')}.</p>
        )}
      </div>

      {open && editing?.mode === 'lines' && <LedgerSheet notebook={open} add={editing.add} onClose={() => setEditing(null)} />}
      {open && editing?.mode === 'folder' && <NotebookSheet notebook={open} onClose={() => setEditing(null)} />}
    </Screen>
  )
}

type TableProps = {
  table: OverviewTable
  /** Les lignes propres au dossier affiché (premier tableau). */
  own: boolean
  /** Rien d'autre à montrer : le tableau vide l'explique. */
  empty: boolean
  onOpen: (row: OverviewRow) => void
  onTitle: () => void
}

function LinesTable({ table, own, empty, onOpen, onTitle }: TableProps) {
  if (own && table.rows.length === 0 && !empty) return null
  const name = table.folder.name || 'Sans titre'
  return (
    <section className="col" style={{ gap: 10 }} aria-label={name}>
      <div className="section-total">
        {own ? (
          <h2>Lignes</h2>
        ) : (
          <h2>
            <button type="button" className="title-link" onClick={onTitle}>{name}</button>
            {!table.folder.countMe && <span className="tag">Exclu</span>}
          </h2>
        )}
        <b className="num">{fmtSigned(table.total)} €</b>
      </div>
      {table.rows.length === 0 ? (
        <p className="muted">{own ? 'Aucune ligne : ajoute une dépense, un revenu ou un crédit avec +.' : 'Dossier vide.'}</p>
      ) : (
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
            {table.rows.map((row, index) => (
              <tr key={index} onClick={() => onOpen(row)} data-excluded={(row.folder && !row.folder.countMe) || undefined}>
                <th scope="row">
                  <button type="button">
                    {row.folder ? row.folder.name || 'Sans titre' : billName(row.line.bill)}
                    {row.folder && <span className="tag">Dossier</span>}
                    {row.line?.bill.linked && <span className="tag">Crédit</span>}
                  </button>
                </th>
                <td className="opt">{detail(row)}</td>
                <td className="opt">{row.line?.bill.day ? `${row.line.bill.day} du mois` : '—'}</td>
                <td className="num">{fmtSigned(row.folder ? row.total : row.line.amount)} €</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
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
