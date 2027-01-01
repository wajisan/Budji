import { useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { nextSort, sortBy, type Sort } from '../../../shared/lib/sort'
import { useSwipeBack } from '../../../shared/lib/swipe'
import { SortHeader } from '../../../shared/ui/SortHeader'
import { useDesktop } from '../../../shared/lib/useMediaQuery'
import { useConfirm } from '../../../shared/ui/ConfirmDialog'
import { ChevronDown, ChevronRight, FolderIcon, PencilIcon, PlusIcon } from '../../../shared/ui/Icons'
import { Logo } from '../../../shared/ui/Logo'
import { Screen } from '../../../shared/ui/Screen'
import { Switch } from '../../../shared/ui/Switch'
import { fromKey, monthLabel, useMonth } from '../../cra'
import { addNotebook, removeItems, setDay, toggleCounted } from '../model/actions'
import { automaticTotal, nextDebit, upcoming, type Debit } from '../model/debits'
import type { LineRef } from '../model/lines'
import { overview, type OverviewLine, type OverviewRow, type OverviewTable } from '../model/overview'
import { childrenOf, removalCount, removalText } from '../model/tree'
import { notebooksStore } from '../model/storage'
import { transferNote } from '../model/transfers'
import { useSchedules } from '../model/useSchedules'
import { folderPath, useEntityId, useEntityResolved, useEntityStored } from '../model/useEntity'
import { billName, dailyDetail, partDetail } from './billText'
import { dragFolder, dragLine, useDropTarget, useLineDrop } from './drag'
import type { Editing } from './editing'
import { LineSheet } from './LineSheet'
import { ManageBar } from './ManageBar'
import { NotebookSheet } from './NotebookSheet'
import { OverviewSummary } from './Overview'
import { PeerTag } from './PeerTag'
import { QuickAdd } from './QuickAdd'
import { SpecialSheet, type Special } from './SpecialSheet'
import '../budget.css'

/** Élément coché en mode « Gérer » : une ligne (`l:dossier:position`) ou un dossier (`f:id`). */
const lineKey = ({ folder, index }: OverviewLine) => `l:${folder.id}:${index}`
const folderKey = (id: string) => `f:${id}`

type Column = 'name' | 'day' | 'amount'

/** Valeur d'une ligne de tableau pour le tri. */
const rowValue = (row: OverviewRow, column: Column) =>
  column === 'name' ? (row.folder ? row.folder.name : billName(row.line.bill)) : column === 'day' ? row.line?.bill.day : row.folder ? row.total : row.line.amount
const tableValue = (table: OverviewTable, column: Column) => (column === 'name' ? table.folder.name : column === 'amount' ? table.total : undefined)

/** Une case du mode « Gérer », dans la première cellule de la ligne. */
type Select = { checked: boolean; toggle: () => void; label: string }

/**
 * Aperçu du mois d'un dossier (`?dossier=`, la racine de l'entité par défaut) : un seul tableau avec ses lignes, une
 * saisie directe, puis un groupe par sous-dossier, replié de base : un clic sur sa ligne le déplie ou le replie,
 * un clic sur son nom ouvre son aperçu.
 * Toute ligne s'ouvre dans son formulaire (une ligne spéciale y a un lien vers son détail). Les colonnes se trient.
 * Le crayon devant le titre modifie le dossier ; lignes et dossiers se déplacent en les glissant.
 * « Gérer » fait apparaître des cases : supprimer, ou donner un jour de prélèvement commun.
 */
export function ApercuScreen() {
  const desktop = useDesktop()
  const entity = useEntityId()
  const navigate = useNavigate()
  const confirm = useConfirm()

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
  const [sort, setSort] = useState<Sort<Column>>(null)
  const roots = childrenOf(notebooksStore.use(), undefined)
  const drop = useDropTarget()
  const lineDrop = useLineDrop()
  const folder = shown.find((n) => n.id === params.get('dossier')) ?? shown[0]
  const schedules = useSchedules(view, folder?.id)
  // Sur mobile, balayer vers la droite remonte au dossier parent, comme la flèche.
  const parent = folder?.parentId === undefined ? undefined : folderPath(entity, folder.parentId)
  useSwipeBack(desktop ? undefined : parent)
  if (!folder) return null

  const data = overview(shown, folder.id)
  const open = editing ? stored.find((n) => n.id === editing.id) : undefined
  const root = folder.parentId === undefined
  const managing = managed?.folder === folder.id
  const picked = managing ? managed.picked : new Set<string>()

  const openLine = ({ folder: owner, index }: OverviewLine) => setEditing({ id: owner.id, mode: 'line', index })
  const sortRows = (rows: OverviewRow[]) => sortBy(rows, sort, rowValue)
  const onSort = (column: Column) => setSort((current) => nextSort(current, column))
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

  const [own, ...unsorted] = data.tables
  const subfolders = sortBy(unsorted, sort, tableValue)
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

  const removePicked = async () => {
    const count = removalText(removalCount(stored, pickedLines, pickedFolders))
    const ok = await confirm({ title: 'Supprimer la sélection ?', message: `Cette suppression efface ${count}${pickedFolders.length > 0 ? ', sous-dossiers compris' : ''}.${transferNote(stored, pickedLines)} Êtes-vous sûr ?`, confirmLabel: 'Supprimer', danger: true })
    if (!ok) return
    removeItems(pickedLines, pickedFolders)
    setManaged({ folder: folder.id, picked: new Set() })
  }
  // Colonnes affichées (dont celle du « + ») : une saisie ne doit pas en créer d'autres sur un écran étroit, où le « + » est au-dessus du tableau.
  const columns = desktop ? 5 : 2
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
    else if (choice === 'transfer') setEditing({ id: parent, mode: 'line', add: 'expense', transfer: true })
    else if (choice === 'share') setEditing({ id: parent, mode: 'line', add: 'expense', share: true })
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

  const editButton = (
    <button type="button" className="icon-btn title-edit" aria-label="Modifier le dossier" onClick={() => setEditing({ id: folder.id, mode: 'folder' })}>
      <PencilIcon size={desktop ? 18 : 20} />
    </button>
  )
  const parentName = shown.find((n) => n.id === folder.parentId)?.name || 'Sans titre'

  return (
    <Screen
      title={folder.name || 'Sans titre'}
      back={parent}
      lead={
        <>
          {root && !desktop && <Link to="/" aria-label="Changer d'entité"><Logo /></Link>}
          {desktop && editButton}
        </>
      }
      actions={desktop ? undefined : editButton}
    >
      <div className="apercu">
        {!root && (
          <div className="folder-head">
            <Switch label={`Compté dans ${parentName}`} checked={folder.countMe} onChange={() => toggleCounted(folder.id)} />
          </div>
        )}

        <OverviewSummary data={data} month={monthLabel(view).toLowerCase()} automatic={automaticTotal(schedules.current)} next={<NextDebit debit={nextDebit(upcoming(schedules, view))} />} tools={desktop && manageButton} />

        <div className="col" style={{ gap: 12 }}>
          {!desktop && (
            <div className="list-head">
              <h2>Budget du mois</h2>
              {manageButton}
              {addButton(folder.id, folder.name, () => setAdding(adding === folder.id ? null : folder.id))}
            </div>
          )}
          {managing && (
            <ManageBar
              count={picked.size}
              lines={pickedLines.length}
              hint="Cochez des lignes ou des dossiers"
              onDay={(day) => {
                setDay(pickedLines, day)
                setManaged({ folder: folder.id, picked: new Set() })
              }}
              onRemove={removePicked}
            />
          )}
          <table className="lines" data-managing={managing || undefined}>
            <thead>
              <tr>
                <th scope="col" className="name-col" aria-sort={!managing && sort?.key === 'name' ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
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
                    <button type="button" className="sort-btn" onClick={() => onSort('name')} aria-label="Trier par nom">
                      Nom<span className="sort-mark" aria-hidden="true">{sort?.key === 'name' ? (sort.dir === 'asc' ? '↑' : '↓') : '↕'}</span>
                    </button>
                  )}
                </th>
                <th scope="col" className="opt">Détail</th>
                <SortHeader label="Le" column="day" sort={sort} onSort={onSort} className="opt" />
                <SortHeader label="Montant" column="amount" sort={sort} onSort={onSort} className="num" />
                <th scope="col" className="add-cell opt">{addButton(folder.id, folder.name, () => setAdding(adding === folder.id ? null : folder.id))}</th>
              </tr>
            </thead>
            <tbody>
              {quickAdd(folder.id, folder.name)}
              {sortRows(own.rows).map((row) => (
                <Row key={row.line!.index} row={row} onOpen={openLine} lineDrop={sort ? undefined : lineDrop} select={row.line && select(lineKey(row.line), billName(row.line.bill))} />
              ))}
            </tbody>
            {subfolders.map((table) => {
              const { id, countMe } = table.folder
              const name = table.folder.name || 'Sans titre'
              const isOpen = unfolded.has(id)
              const groupSelect = select(folderKey(id), name)
              // La ligne déplie ou replie le sous-dossier ; seul son nom ouvre son aperçu.
              const onGroup = () => {
                if (groupSelect) return groupSelect.toggle()
                if (isOpen && adding === id) setAdding(null)
                toggle(id)
              }
              return (
                <tbody key={id} className="group" data-excluded={!countMe || undefined} {...drop(id)}>
                  <tr
                    className="group-row"
                    tabIndex={0}
                    onClick={onGroup}
                    onKeyDown={(event) => event.key === 'Enter' && event.target === event.currentTarget && onGroup()}
                    {...(managing ? undefined : dragFolder(id))}
                  >
                    <th scope="row" colSpan={desktop ? 3 : 1}>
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
                        <FolderLink entity={entity} id={id} name={name} />
                      </span>
                    </th>
                    <td className="num">{fmtSigned(table.total)} €</td>
                    <td className="add-cell opt">
                      {addButton(id, name, () => {
                        if (!isOpen) toggle(id)
                        setAdding(adding === id ? null : id)
                      })}
                    </td>
                  </tr>
                  {quickAdd(id, name)}
                  {isOpen &&
                    sortRows(table.rows).map((row) => (
                      <Row
                        key={row.folder ? row.folder.id : row.line.index}
                        row={row}
                        nested
                        drop={drop}
                        lineDrop={sort ? undefined : lineDrop}
                        onOpen={openLine}
                        entity={entity}
                        select={row.line ? select(lineKey(row.line), billName(row.line.bill)) : select(folderKey(row.folder.id), row.folder.name || 'Sans titre')}
                      />
                    ))}
                  {isOpen && !desktop && !managing && (
                    <tr className="add-row">
                      <td colSpan={columns}>
                        <button
                          type="button"
                          aria-expanded={adding === id}
                          aria-label={`Ajouter une ligne dans ${name}`}
                          onClick={(event) => {
                            event.stopPropagation()
                            setAdding(adding === id ? null : id)
                          }}
                        >
                          <PlusIcon size={16} /> Ajouter une ligne
                        </button>
                      </td>
                    </tr>
                  )}
                </tbody>
              )
            })}
          </table>
          <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => setEditing({ id: addNotebook(folder.id).id, mode: 'folder' })}>
            <PlusIcon size={16} /> Ajouter un dossier
          </button>
        </div>
      </div>

      {specialFolder && <SpecialSheet name={specialFolder.name || 'Sans titre'} transfer={roots.length > 1} share={specialFolder.bills.length > 0} onPick={(choice) => pickSpecial(specialFolder.id, choice)} onClose={() => setSpecial(null)} />}
      {open && editing?.mode === 'line' && <LineSheet notebook={open} index={editing.index} add={editing.add} transfer={editing.transfer} share={editing.share} onClose={() => setEditing(null)} />}
      {open && editing?.mode === 'folder' && <NotebookSheet notebook={open} onClose={() => setEditing(null)} />}
    </Screen>
  )
}

/** Nom d'un sous-dossier : seul endroit de sa ligne qui ouvre son aperçu. */
function FolderLink({ entity, id, name }: { entity: string; id: string; name: string }) {
  return (
    <Link to={folderPath(entity, id)} className="title-link folder-link" draggable={false} onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
      {name}
    </Link>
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
  /** Entité ouverte : le nom d'un sous-sous-dossier mène à son aperçu. */
  entity?: string
  /** Mode « Gérer » : un clic coche la ligne au lieu de l'ouvrir. */
  select?: Select
}

function Row({ row, onOpen, nested, drop, lineDrop, entity, select }: RowProps) {
  const folder = row.folder
  // Un sous-sous-dossier ne s'ouvre que par son nom : sa ligne ne fait rien.
  const activate = select ? select.toggle : folder ? undefined : onOpen && (() => onOpen(row.line))
  const ref = row.line && { folder: row.line.folder.id, index: row.line.index }
  let name: ReactNode = folder ? entity ? <FolderLink entity={entity} id={folder.id} name={folder.name || 'Sans titre'} /> : folder.name || 'Sans titre' : <span className="line-label">{billName(row.line.bill)}</span>
  // Sur mobile, le détail et le jour (colonnes du cadre large) passent sous le nom.
  const sub = [detail(row), row.line?.bill.day && `le ${row.line.bill.day}`].filter(Boolean).join(' · ')
  if (row.line?.bill.linked) name = <>{name}<span className="tag">Crédit</span></>
  if (row.line?.bill.transfer) name = <>{name}<PeerTag bill={row.line.bill} /></>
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
          <span className="line-text">
            {name}
            {sub && <span className="line-sub">{sub}</span>}
          </span>
        </span>
      </th>
      <td className="opt">{detail(row)}</td>
      <td className="opt">{row.line?.bill.day ? `${row.line.bill.day} du mois` : '—'}</td>
      <td className="num">{fmtSigned(folder ? row.total : row.line.amount)} €</td>
      <td className="add-cell opt" />
    </tr>
  )
}

function detail(row: OverviewRow): string {
  if (row.folder) return ''
  const { bill, amount } = row.line
  if (bill.daily) return dailyDetail(bill.daily)
  if (bill.part) return partDetail(bill.part)
  if (bill.linked) return !bill.linked.name ? 'Crédit supprimé' : amount === 0 ? 'Rien ce mois-ci' : 'Mensualité'
  return ''
}

function NextDebit({ debit }: { debit: Debit | undefined }) {
  const entity = useEntityId()
  if (!debit?.date) return null
  return (
    <Link to={`/e/${entity}/prelevements`} className="figure figure-next">
      <span className="label">Prochain prélèvement</span>
      <b>{`Le ${SHORT_DATE.format(fromKey(debit.date))}`}</b>
      <span className="small">{billName(debit.line.bill)} · {fmtAmount(-debit.amount)} €</span>
    </Link>
  )
}

const SHORT_DATE = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
