import { useMemo, useState } from 'react'
import { fmtSigned } from '../../../shared/lib/format'
import { useMediaQuery } from '../../../shared/lib/useMediaQuery'
import { PlusIcon } from '../../../shared/ui/Icons'
import { Screen } from '../../../shared/ui/Screen'
import { craStore, monthWorkedDays, useMonth } from '../../cra'
import { loansStore, monthPayment } from '../../loans'
import { addNotebook } from '../model/actions'
import { dependsOnMonth, resolveMonth } from '../model/resolve'
import { notebooksStore } from '../model/storage'
import { childrenOf, flatten, folderTotal, grandTotal } from '../model/tree'
import { BudgetDesktop } from './BudgetDesktop'
import { CalendarSheet } from './CalendarSheet'
import type { Editing } from './editing'
import { LedgerSheet } from './LedgerSheet'
import { MonthPicker } from './MonthPicker'
import { NotebookCard } from './NotebookCard'
import { NotebookSheet } from './NotebookSheet'
import '../budget.css'

export function BudgetScreen() {
  const notebooks = notebooksStore.use()
  const [editing, setEditing] = useState<Editing>(null)
  const desktop = useMediaQuery('(min-width: 900px)')
  const [view, setView] = useMonth()
  const calendars = craStore.use()
  const [calendarOf, setCalendarOf] = useState<string | null>(null)
  // Les montants affichés sont ceux du mois choisi ; l'édition part toujours des carnets enregistrés.
  const loans = loansStore.use()
  const shown = useMemo(
    () =>
      resolveMonth(notebooks, {
        daysOf: (id) => monthWorkedDays(calendars, id, view),
        loanOf: (id) => {
          const loan = loans.find((l) => l.id === id)
          return loan && { name: loan.name, payment: monthPayment(loan, view) }
        },
      }),
    [notebooks, calendars, loans, view],
  )
  const calendarFolder = shown.find((n) => n.id === calendarOf)
  const month = shown.some((n) => n.bills.some(dependsOnMonth)) ? <MonthPicker view={view} onChange={setView} /> : null
  const open = editing ? notebooks.find((n) => n.id === editing.id) : undefined
  const close = () => setEditing(null)
  const add = (parentId?: string) => {
    const { id } = addNotebook(parentId)
    setEditing({ id, side: null })
    return id
  }

  return (
    <Screen title="Budget">
      {desktop ? (
        <BudgetDesktop notebooks={shown} month={month} view={view} onViewChange={setView} onEdit={setEditing} onAdd={add} />
      ) : (
        <>
          <div className="col" style={{ gap: 6 }}>
            <div className="big"><b>{fmtSigned(grandTotal(shown))}</b><span>€</span></div>
            <span className="muted">Total restant par mois</span>
          </div>
          {month}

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
