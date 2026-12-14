import { useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { DAY_ERROR, parseDay } from '../../../shared/lib/day'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { useDesktop } from '../../../shared/lib/useMediaQuery'
import { useConfirm } from '../../../shared/ui/ConfirmDialog'
import { ChevronDown, ChevronRight, FolderIcon, PencilIcon, PlusIcon } from '../../../shared/ui/Icons'
import { Logo } from '../../../shared/ui/Logo'
import { Screen } from '../../../shared/ui/Screen'
import { Switch } from '../../../shared/ui/Switch'
import { useMediaQuery } from '../../../shared/lib/useMediaQuery'
import { useMonth, type MonthView } from '../../cra'
import { addNotebook, removeItems, setDay, toggleCounted } from '../model/actions'
import { automaticTotal, daysInMonth, debitSchedule, nextDebit, type Debit } from '../model/debits'
import type { LineRef } from '../model/lines'
import { overview, type OverviewLine, type OverviewRow } from '../model/overview'
import { removalCount, removalText } from '../model/tree'
import { folderPath, useEntityId, useEntityResolved, useEntityStored } from '../model/useEntity'
import { billName, dailyDetail } from './billText'
import { dragFolder, dragLine, useDropTarget, useLineDrop } from './drag'
import type { Editing } from './editing'
import { LineSheet } from './LineSheet'
import { NotebookSheet } from './NotebookSheet'
import { OverviewSummary } from './Overview'
import { QuickAdd } from './QuickAdd'
import { SpecialSheet, type Special } from './SpecialSheet'
import '../budget.css'

/** Élément coché en mode « Gérer » : une ligne (`l:dossier:position`) ou un dossier (`f:id`). */
const lineKey = ({ folder, index }: OverviewLine) => `l:${folder.id}:${index}`
const folderKey = (id: string) => `f:${id}`

/** Une case du mode « Gérer », dans la première cellule de la ligne. */
type Select = { checked: boolean; toggle: () => void; label: string }

/**
 * Aperçu du mois d'un dossier (`?dossier=`, la racine de l'entité par défaut) : un seul tableau avec ses lignes, une
 * saisie directe, puis un groupe par sous-dossier, replié de base : un clic le déplie, un second ouvre son aperçu.
 * Le crayon devant le titre modifie le dossier ; lignes et dossiers se déplacent en les glissant.
 * « Gérer » fait apparaître des cases : supprimer, ou donner un jour de prélèvement commun.
 */
export function ApercuScreen() {
  const desktop = useDesktop()
  const entity = useEntityId()
  const navigate = useNavigate()
  const confirm = useConfirm()
  const { pathname, search } = useLocation()
  const [params] = useSearchParams()
  // Le mois est celui choisi au calendrier : il chiffre les lignes au TJM et les crédits.
  const [view] = useMonth()
  const stored = useEntityStored()
  const shown = useEntityResolved(view)
  const [editing, setEditing] = useState<Editing>(null)
  const [unfolded, setUnfolded] = useState<ReadonlySet<string>>(new Set())
  const [adding, setAdding] = useState<string | null>(null)
  const [special, setSpecial] = useState<string | null>(null)
  // Mode « Gérer » : propre au dossier affiché, perdu quand on en change.
  const [managed, setManaged] = useState<{ folder: string; picked: ReadonlySet<string> } | null>(null)
  const [commonDay, setCommonDay] = useState('')
  const narrow = useMediaQuery('(max-width: 640px)')
  const drop = useDropTarget()
  const lineDrop = useLineDrop()
  const folder = shown.find((n) => n.id === params.get('dossier')) ?? shown[0]
  if (!folder) return null

  const data = overview(shown, folder.id)
  const debits = debitSchedule(data.lines, daysInMonth(view))
  const open = editing ? stored.find((n) => n.id === editing.id) : undefined
  const root = folder.parentId === undefined
  const here = pathname + search
  const managing = managed?.folder === folder.id
  const picked = managing ? managed.picked : new Set<string>()

  const openLine = ({ folder: owner, index, bill }: OverviewLine) => {
    if (bill.linked?.name) navigate(`/e/${entity}/credits/${bill.linked.id}`, { state: { back: here } })
    // Une ligne au TJM s'ouvre au calendrier, son TJM prêt à changer ; la flèche ramène ici.
    else if (bill.daily) navigate(`/e/${entity}/cra?ligne=${encodeURIComponent(bill.daily.calendar)}`, { state: { back: here } })
    else setEditing({ id: owner.id, mode: 'line', index })
  }
  const openFolder = (id: string) => navigate(folderPath(entity, id))
  const toggle = (id: string) =>
    setUnfolded((previous) => {
      const next = new Set(previous)
      if (!next.delete(id)) next.add(id)
      return next
    })
  const pick = (key: string) =>
    setManaged((current) => {
      const next = new Set(current?.folder === folder.id ? current.picked : [])
      if (!next.delete(key)) next.add(key)
      return { folder: folder.id, picked: next }
    })
  const select = (key: string, label: string): Select | undefined => (managing ? { checked: picked.has(key), toggle: () => pick(key), label } : undefined)

  const [own, ...subfolders] = data.tables
  const pickedLines: LineRef[] = [...picked].flatMap((key) => {
    const [kind, id, index] = key.split(':')
    return kind === 'l' ? [{ folder: id, index: Number(index) }] : []
  })
  const pickedFolders = [...picked].flatMap((key) => (key.startsWith('f:') ? [key.slice(2)] : []))
  const visibleKeys = [
    ...own.rows.map((row) => lineKey(row.line!)),
    ...subfolders.map((table) => folderKey(table.folder.id)),
  ]
  const allPicked = visibleKeys.length > 0 && visibleKeys.every((key) => picked.has(key))
  const dayValue = parseDay(commonDay.trim())

  const removePicked = async () => {
    const count = removalText(removalCount(stored, pickedLines, pickedFolders))
    const ok = await confirm({ title: 'Supprimer la sélection ?', message: `Cette suppression efface ${count}, sous-dossiers compris. Êtes-vous sûr ?`, confirmLabel: 'Supprimer', danger: true })
    if (!ok) return
    removeItems(pickedLines, pickedFolders)
    setManaged({ folder: folder.id, picked: new Set() })
  }
  const applyDay = () => {
    if (dayValue === undefined) return
    setDay(pickedLines, dayValue)
    setCommonDay('')
    setManaged({ folder: folder.id, picked: new Set() })
  }

  // Colonnes affichées : une saisie ne doit pas en créer d'autres sur un écran étroit.
  const columns = narrow ? 2 : 4
  const quickAdd = (id: string, name: string) => (
    <tr className="quick-row" data-open={adding === id} onClick={(event) => event.stopPropagation()}>
      <td colSpan={columns}>
        <QuickAdd folder={id} name={name || 'Sans titre'} open={adding === id} onClose={() => setAdding(null)} onSpecial={() => setSpecial(id)} />
      </td>
    </tr>
  )
  const pickSpecial = (parent: string, choice: Special) => {
    setSpecial(null)
    setAdding(null)
    if (choice === 'day') setEditing({ id: parent, mode: 'line', add: 'day' })
    else if (choice === 'loan') navigate(`/e/${entity}/credits/nouveau?dossier=${parent}`)
    else {
      const { id } = addNotebook(parent)
      navigate(folderPath(entity, id))
      setEditing({ id, mode: 'folder' })
    }
  }
  const specialFolder = shown.find((n) => n.id === special)
  const addButton = (id: string, name: string, onClick: () => void) => (
    <button
      type="button"
      className="add-btn"
      aria-label={`Ajouter une ligne dans ${name || 'Sans titre'}`}
      aria-expanded={adding === id}
      onClick={(event) => {
        event.stopPropagation()
        onClick()
      }}
    >
      <PlusIcon size={18} />
    </button>
  )
  const manageButton = (
    <button type="button" className="badge" aria-pressed={managing} onClick={() => setManaged(managing ? null : { folder: folder.id, picked: new Set() })}>
      {managing ? 'Terminer' : 'Gérer'}
    </button>
  )

  return (
    <Screen
      title={folder.name || 'Sans titre'}
      back={root ? undefined : folderPath(entity, folder.parentId!)}
      lead={
        <>
          {root && !desktop && <Link to="/" aria-label="Changer d'entité"><Logo /></Link>}
          <button type="button" className="icon-btn title-edit" aria-label="Modifier le dossier" onClick={() => setEditing({ id: folder.id, mode: 'folder' })}>
            <PencilIcon size={18} />
          </button>
        </>
      }
    >
      <div className="apercu">
        {!root && (
          <div className="folder-head">
            <Switch label="Compté" checked={folder.countMe} onChange={() => toggleCounted(folder.id)} />
          </div>
        )}

        <OverviewSummary data={data} automatic={automaticTotal(debits)} next={<NextDebit debit={nextDebit(debits, view)} view={view} />} tools={manageButton} />

        <div className="col" style={{ gap: 12 }}>
          {managing && (
            <div className="manage-bar" role="toolbar" aria-label="Sélection">
              <span className="small">
                {picked.size === 0 ? 'Coche des lignes ou des dossiers' : `${picked.size} sélectionné${picked.size > 1 ? 's' : ''}`}
              </span>
              <form
                className="manage-day"
                onSubmit={(event) => {
                  event.preventDefault()
                  applyDay()
                }}
              >
                <input
                  className="text-in"
                  inputMode="numeric"
                  placeholder="Jour"
                  aria-label="Jour de prélèvement commun (1 à 31)"
                  aria-invalid={commonDay.trim() !== '' && dayValue === undefined}
                  title={DAY_ERROR}
                  value={commonDay}
                  onChange={(event) => setCommonDay(event.target.value)}
                />
                <button type="submit" className="btn-add" disabled={pickedLines.length === 0 || dayValue === undefined}>Mettre ce jour</button>
              </form>
              <button type="button" className="link-btn danger" disabled={picked.size === 0} onClick={removePicked}>Supprimer</button>
            </div>
          )}
          <table className="lines" data-managing={managing || undefined}>
            <thead>
              <tr>
                <th scope="col">
                  {managing ? (
                    <label className="line-name">
                      <input
                        type="checkbox"
                        className="pick"
                        checked={allPicked}
                        onChange={() => setManaged({ folder: folder.id, picked: new Set(allPicked ? [] : visibleKeys) })}
                      />
                      Tout
                    </label>
                  ) : (
                    'Nom'
                  )}
                </th>
                <th scope="col" className="opt">Détail</th>
                <th scope="col" className="opt">Le</th>
                <th scope="col" className="add-cell">{addButton(folder.id, folder.name, () => setAdding(adding === folder.id ? null : folder.id))}</th>
              </tr>
            </thead>
            <tbody>
              {quickAdd(folder.id, folder.name)}
              {own.rows.map((row, index) => (
                <Row key={index} row={row} onOpen={openLine} lineDrop={lineDrop} select={row.line && select(lineKey(row.line), billName(row.line.bill))} />
              ))}
            </tbody>
            {subfolders.map((table) => {
              const { id, countMe } = table.folder
              const name = table.folder.name || 'Sans titre'
              const isOpen = unfolded.has(id)
              const groupSelect = select(folderKey(id), name)
              // Un premier clic déplie le sous-dossier, le suivant ouvre son aperçu.
              const onGroup = () => (groupSelect ? groupSelect.toggle() : isOpen ? openFolder(id) : toggle(id))
              return (
                <tbody key={id} className="group" data-excluded={!countMe || undefined} {...drop(id)}>
                  <tr
                    className="group-row"
                    tabIndex={0}
                    onClick={onGroup}
                    onKeyDown={(event) => event.key === 'Enter' && event.target === event.currentTarget && onGroup()}
                    {...(managing ? undefined : dragFolder(id))}
                  >
                    <th scope="row" colSpan={columns - 1}>
                      <span className="line-name">
                        {groupSelect && <Check select={groupSelect} />}
                        <button
                          type="button"
                          className="row-btn"
                          aria-expanded={isOpen}
                          aria-label={`Lignes de ${name}`}
                          onClick={(event) => {
                            event.stopPropagation()
                            if (isOpen && adding === id) setAdding(null)
                            toggle(id)
                          }}
                        >
                          {isOpen ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
                        </button>
                        <FolderIcon size={16} />
                        <span className="title-link">{name}</span>
                      </span>
                    </th>
                    <td className="num">
                      <span className="total-add">
                        {fmtSigned(table.total)} €
                        {addButton(id, name, () => {
                          if (!isOpen) toggle(id)
                          setAdding(adding === id ? null : id)
                        })}
                      </span>
                    </td>
                  </tr>
                  {quickAdd(id, name)}
                  {isOpen &&
                    table.rows.map((row, index) => (
                      <Row
                        key={index}
                        row={row}
                        nested
                        drop={drop}
                        lineDrop={lineDrop}
                        onOpen={openLine}
                        onFolder={openFolder}
                        select={row.line ? select(lineKey(row.line), billName(row.line.bill)) : select(folderKey(row.folder.id), row.folder.name || 'Sans titre')}
                      />
                    ))}
                </tbody>
              )
            })}
          </table>
          <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setEditing({ id: addNotebook(folder.id).id, mode: 'folder' })}>
            <PlusIcon size={16} /> Ajouter un dossier
          </button>
        </div>
      </div>

      {specialFolder && <SpecialSheet name={specialFolder.name || 'Sans titre'} onPick={(choice) => pickSpecial(specialFolder.id, choice)} onClose={() => setSpecial(null)} />}
      {open && editing?.mode === 'line' && <LineSheet notebook={open} index={editing.index} add={editing.add} onClose={() => setEditing(null)} />}
      {open && editing?.mode === 'folder' && <NotebookSheet notebook={open} onClose={() => setEditing(null)} />}
    </Screen>
  )
}

function Check({ select }: { select: Select }) {
  return (
    <input
      type="checkbox"
      className="pick"
      aria-label={`Sélectionner ${select.label}`}
      checked={select.checked}
      onClick={(event) => event.stopPropagation()}
      onChange={select.toggle}
    />
  )
}

type RowProps = {
  row: OverviewRow
  /** Ouvre une ligne : son formulaire, son crédit ou son calendrier. */
  onOpen?: (line: OverviewLine) => void
  nested?: boolean
  /** Un sous-sous-dossier affiché accepte aussi une ligne ou un dossier. */
  drop?: ReturnType<typeof useDropTarget>
  /** Une ligne en reçoit une autre : changement d'ordre, ou rangement dans son dossier. */
  lineDrop?: ReturnType<typeof useLineDrop>
  /** Un sous-sous-dossier s'ouvre lui-même, pas le groupe qui le contient. */
  onFolder?: (id: string) => void
  /** Mode « Gérer » : un clic coche la ligne au lieu de l'ouvrir. */
  select?: Select
}

function Row({ row, onOpen, nested, drop, lineDrop, onFolder, select }: RowProps) {
  const folder = row.folder
  const activate = select ? select.toggle : folder ? onFolder && (() => onFolder(folder.id)) : onOpen && (() => onOpen(row.line))
  const ref = row.line && { folder: row.line.folder.id, index: row.line.index }
  let name: ReactNode = folder ? folder.name || 'Sans titre' : billName(row.line.bill)
  if (row.line?.bill.linked) name = <>{name}<span className="tag">Crédit</span></>
  return (
    <tr
      className={nested ? 'nested' : undefined}
      data-excluded={(folder && !folder.countMe) || undefined}
      {...(folder ? drop?.(folder.id) : undefined)}
      {...(ref ? lineDrop?.(ref) : undefined)}
      {...(select ? undefined : folder ? dragFolder(folder.id) : ref && dragLine(ref))}
      {...(activate
        ? {
            tabIndex: 0,
            onClick: (event: MouseEvent) => {
              event.stopPropagation()
              activate()
            },
            onKeyDown: (event: KeyboardEvent) => {
              if (event.key !== 'Enter' || event.target !== event.currentTarget) return
              event.stopPropagation()
              activate()
            },
          }
        : undefined)}
    >
      <th scope="row">
        <span className="line-name">
          {select && <Check select={select} />}
          {folder && <FolderIcon size={16} />}
          {name}
        </span>
      </th>
      <td className="opt">{detail(row)}</td>
      <td className="opt">{row.line?.bill.day ? `${row.line.bill.day} du mois` : '—'}</td>
      <td className="num">{fmtSigned(folder ? row.total : row.line.amount)} €</td>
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
