import { useState } from 'react'
import { Link } from 'react-router'
import { useDesktop } from '../../../shared/lib/useMediaQuery'
import { ChevronRight, PlusIcon } from '../../../shared/ui/Icons'
import { Logo } from '../../../shared/ui/Logo'
import { Screen } from '../../../shared/ui/Screen'
import { useMonth } from '../../cra'
import { loansStore } from '../../loans'
import { addNotebook } from '../model/actions'
import { overview } from '../model/overview'
import { dependsOnMonth } from '../model/resolve'
import { notebooksStore } from '../model/storage'
import { childrenOf, flatten, folderTotal } from '../model/tree'
import { useResolvedNotebooks } from '../model/useResolved'
import { BudgetDesktop } from './BudgetDesktop'
import { CalendarSheet } from './CalendarSheet'
import type { Editing } from './editing'
import { LedgerSheet } from './LedgerSheet'
import { MonthPicker } from './MonthPicker'
import { NotebookCard } from './NotebookCard'
import { NotebookSheet } from './NotebookSheet'
import { OverviewSummary } from './Overview'
import '../budget.css'

export function BudgetScreen() {
  const notebooks = notebooksStore.use()
  const [editing, setEditing] = useState<Editing>(null)
  const desktop = useDesktop()
  const [view, setView] = useMonth()
  const [calendarOf, setCalendarOf] = useState<string | null>(null)
  const shown = useResolvedNotebooks(view)
  const loanCount = loansStore.use().length
  const calendarFolder = shown.find((n) => n.id === calendarOf)
  const month = <MonthPicker view={view} onChange={setView} />
  const monthly = shown.some((n) => n.bills.some(dependsOnMonth))
  const open = editing ? notebooks.find((n) => n.id === editing.id) : undefined
  const close = () => setEditing(null)
  const add = (parentId?: string) => {
    const { id } = addNotebook(parentId)
    setEditing({ id, side: null })
    return id
  }

  return (
    <Screen title={desktop ? 'Budget' : 'Budgets'} actions={desktop && monthly ? month : undefined} lead={desktop ? undefined : <Logo />}>
      {desktop ? (
        <BudgetDesktop notebooks={shown} view={view} onViewChange={setView} onEdit={setEditing} onAdd={add} />
      ) : (
        <>
          {month}
          <OverviewSummary data={overview(shown)} />

          <div className="notebooks">
            {flatten(shown).map(({ notebook, depth }) => (
              <NotebookCard
                key={notebook.id}
                notebook={notebook}
                depth={depth}
                total={childrenOf(shown, notebook.id).length > 0 ? folderTotal(shown, notebook) : undefined}
                onCalendar={notebook.bills.some((bill) => bill.daily) ? setCalendarOf : undefined}
                onEdit={setEditing}
              />
            ))}
          </div>

          <div className="rows">
            <Link to="/credits" className="row">
              <span className="stack">
                <span className="t">Crédits</span>
                <span className="small">{loanCount === 0 ? 'Aucun crédit' : `${loanCount} crédit${loanCount > 1 ? 's' : ''}`}</span>
              </span>
              <ChevronRight />
            </Link>
          </div>

          <button type="button" className="fab" aria-label="Ajouter un dossier" onClick={() => add()}>
            <PlusIcon size={28} />
          </button>
        </>
      )}

      {calendarFolder && <CalendarSheet folder={calendarFolder} view={view} onViewChange={setView} onClose={() => setCalendarOf(null)} />}
      {open && editing?.side && <LedgerSheet notebook={open} side={editing.side} category={editing.category} onClose={close} />}
      {open && editing?.side === null && <NotebookSheet notebook={open} onClose={close} />}
    </Screen>
  )
}
