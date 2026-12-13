import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router'
import { fmtAmount, fmtSigned } from '../../../shared/lib/format'
import { PencilIcon, PlusIcon } from '../../../shared/ui/Icons'
import { Segmented } from '../../../shared/ui/Segmented'
import type { MonthView } from '../../cra'
import { toggleCounted } from '../model/actions'
import { balance, monthly } from '../model/bills'
import { groupByCategory, NO_CATEGORY } from '../model/categories'
import { childrenOf, flatten, folderSideTotal, folderTotal, grandTotal } from '../model/tree'
import type { LedgerSide, Notebook } from '../model/types'
import type { Editing } from './editing'
import { FolderCalendar } from './FolderCalendar'

type Props = {
  /** Carnets chiffrés pour le mois affiché. */
  notebooks: Notebook[]
  /** Choix du mois, présent quand une ligne dépend de lui. */
  month: ReactNode
  view: MonthView
  onViewChange: (view: MonthView) => void
  onEdit: (target: Editing) => void
  onAdd: (parentId?: string) => string
}

const SIDES: { side: LedgerSide; title: string; add: string }[] = [
  { side: 'income', title: 'Revenus', add: 'Revenu' },
  { side: 'expense', title: 'Dépenses', add: 'Dépense' },
]

/** Vue large : l'arborescence des dossiers à gauche, les blocs du dossier choisi à droite. */
export function BudgetDesktop({ notebooks, month, view, onViewChange, onEdit, onAdd }: Props) {
  const [params, setParams] = useSearchParams()
  const rows = flatten(notebooks)
  const selected = notebooks.find((n) => n.id === params.get('dossier')) ?? rows[0]?.notebook
  const select = (id: string) => setParams({ dossier: id }, { replace: true })
  const add = (parentId?: string) => select(onAdd(parentId))

  return (
    <div className="budget-desktop">
      <aside className="folders">
        {month}
        <div className="col" style={{ gap: 2 }}>
          <span className="label">Total restant par mois</span>
          <b className="folders-total num">{fmtSigned(grandTotal(notebooks))} €</b>
        </div>
        <nav className="col" aria-label="Dossiers">
          {rows.map(({ notebook, depth }) => (
            <button
              key={notebook.id}
              type="button"
              className={notebook.countMe ? 'folder' : 'folder excluded'}
              aria-current={notebook.id === selected?.id ? 'true' : undefined}
              style={{ paddingLeft: 12 + depth * 18 }}
              onClick={() => select(notebook.id)}
            >
              <span>{notebook.name || 'Sans titre'}</span>
              <span className="num">{fmtSigned(folderTotal(notebooks, notebook))} €</span>
            </button>
          ))}
        </nav>
        <button type="button" className="link-btn" style={{ alignSelf: 'flex-start' }} onClick={() => add()}>
          <PlusIcon size={18} /> Dossier
        </button>
      </aside>

      {selected && (
        <FolderDetail
          notebooks={notebooks}
          folder={selected}
          calendarOpen={params.get('vue') === 'calendrier' && selected.bills.some((bill) => bill.daily)}
          onTab={(tab) => setParams(tab === 'calendar' ? { dossier: selected.id, vue: 'calendrier' } : { dossier: selected.id }, { replace: true })}
          view={view}
          onViewChange={onViewChange}
          onEdit={onEdit}
          onSelect={select}
          onAddChild={() => add(selected.id)}
        />
      )}
    </div>
  )
}

type DetailProps = {
  notebooks: Notebook[]
  folder: Notebook
  calendarOpen: boolean
  onTab: (tab: 'budget' | 'calendar') => void
  view: MonthView
  onViewChange: (view: MonthView) => void
  onEdit: (target: Editing) => void
  onSelect: (id: string) => void
  onAddChild: () => void
}

function FolderDetail({ notebooks, folder, calendarOpen, onTab, view, onViewChange, onEdit, onSelect, onAddChild }: DetailProps) {
  const { id, name, countMe } = folder
  const children = childrenOf(notebooks, id)

  return (
    <section className="folder-detail" aria-label={name}>
      <header className="folder-head">
        <h2>{name || 'Sans titre'}</h2>
        <button type="button" className="badge" aria-pressed={countMe} onClick={() => toggleCounted(id)}>
          {countMe ? 'Compté' : 'Exclu'}
        </button>
        <button type="button" className="link-btn" onClick={() => onEdit({ id, side: null })}>
          <PencilIcon size={16} /> Modifier
        </button>
      </header>

      {folder.bills.some((bill) => bill.daily) && (
        <Segmented
          label="Vue du dossier"
          value={calendarOpen ? 'calendar' : 'budget'}
          options={[{ value: 'budget', label: 'Budget' }, { value: 'calendar', label: 'Calendrier' }]}
          onChange={onTab}
        />
      )}

      <div className="stats">
        <Stat label="Reste par mois" value={fmtSigned(folderTotal(notebooks, folder))} />
        <Stat label="Revenus" value={fmtAmount(folderSideTotal(notebooks, folder, 'income'))} />
        <Stat label="Dépenses" value={fmtAmount(folderSideTotal(notebooks, folder, 'expense'))} />
      </div>

      {calendarOpen ? (
        <FolderCalendar folder={folder} view={view} onViewChange={onViewChange} />
      ) : (
        <>
          {SIDES.map(({ side, title, add }) => (
          <div key={side} className="col" style={{ gap: 10 }}>
            <div className="side-head">
              <h3 className="label">{title}</h3>
              <button type="button" className="text-btn" onClick={() => onEdit({ id, side })}>
                <PlusIcon size={16} /> {add}
              </button>
            </div>
            <div className="blocks">
              {groupByCategory(folder.bills, side).map((group) => (
                <button
                  key={group.category}
                  type="button"
                  className="block"
                  aria-label={`${title}, ${group.category}, modifier`}
                  onClick={() => onEdit({ id, side, category: group.category === NO_CATEGORY ? undefined : group.category })}
                >
                  <span className="block-head">
                    <span>{group.category}</span>
                    <span className="num">{fmtAmount(group.total)} €</span>
                  </span>
                  {group.bills.map((bill, index) => (
                    <span key={index} className="block-line">
                      <span>{bill.label || (bill.daily ? 'Freelance' : '')}</span>
                      <span className="num">
                        {bill.daily && <em>{dailyDetail(bill.daily)} · </em>}
                        {bill.linked?.name && <em>{bill.value === 0 ? 'rien ce mois-ci' : 'crédit'} · </em>}
                        {bill.period === 'year' && <em>{fmtAmount(Math.abs(bill.value))} €/an · </em>}
                        {fmtAmount(Math.abs(monthly(bill)))} €
                      </span>
                    </span>
                  ))}
                </button>
              ))}
            </div>
          </div>
        ))}

        <div className="col" style={{ gap: 10 }}>
          <div className="side-head">
            <h3 className="label">Sous-dossiers</h3>
            <button type="button" className="text-btn" onClick={onAddChild}>
              <PlusIcon size={16} /> Sous-dossier
            </button>
          </div>
          {children.length > 0 && (
            <div className="rows">
              {children.map((child) => (
                <button key={child.id} type="button" className="row" onClick={() => onSelect(child.id)}>
                  <span className="stack">
                    <span className="t">{child.name || 'Sans titre'}</span>
                    {!child.countMe && <span className="small">Exclu du total</span>}
                  </span>
                  <span className="v">{fmtSigned(folderTotal(notebooks, child))} €</span>
                </button>
              ))}
              <p className="small">Lignes propres à « {name} » : {fmtSigned(balance(folder.bills))} €</p>
            </div>
          )}
        </div>
        </>
      )}
    </section>
  )
}

const dailyDetail = ({ tjm, days, charges }: { tjm: number; days: number; charges: number }) =>
  `${fmtAmount(tjm)} € × ${days} j${charges ? ` − ${fmtAmount(charges)} %` : ''}`

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat">
      <span className="label">{label}</span>
      <b>{value} €</b>
    </div>
  )
}
