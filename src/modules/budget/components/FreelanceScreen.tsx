import { useState } from 'react'
import { FolderOptions } from './FolderOptions'
import { fmtCents } from '../../../shared/lib/format'
import { Screen } from '../../../shared/ui/Screen'
import { Segmented } from '../../../shared/ui/Segmented'
import { CraCalendar, MAIN_CALENDAR, monthLabel, useMonth, type MonthView } from '../../cra'
import { addBill, addNotebook, setDailyRate } from '../model/actions'
import { parseCharges, toBill } from '../model/bills'
import { assignCalendars } from '../model/freelance'
import { notebooksStore } from '../model/storage'
import { flatten } from '../model/tree'
import type { Bill, Notebook } from '../model/types'
import { useEntityId, useEntityResolved, useEntityStored } from '../model/useEntity'
import '../budget.css'

/** Freelance & CRA : les jours travaillés à gauche, le revenu du mois qu'ils donnent à droite. */
export function FreelanceScreen() {
  const [view, setView] = useMonth()
  const notebooks = useEntityResolved(view)
  const lines = flatten(notebooks).flatMap(({ notebook }) =>
    notebook.bills.flatMap((bill, index) => (bill.daily ? [{ folder: notebook, bill, daily: bill.daily, index }] : [])),
  )
  const [chosen, setChosen] = useState<string>()
  const line = lines.find((l) => l.daily.calendar === chosen) ?? lines[0]
  const calendar = line?.daily.calendar ?? MAIN_CALENDAR

  return (
    <Screen title="Calendrier">
      <div className="freelance">
        {lines.length > 1 && (
          <Segmented
            label="Ligne freelance"
            value={calendar}
            options={lines.map((l) => ({ value: l.daily.calendar, label: l.bill.label || l.folder.name || 'Freelance' }))}
            onChange={setChosen}
          />
        )}
        <div className="freelance-body">
          <div className="folder-calendar">
            <CraCalendar key={calendar} calendarId={calendar} view={view} onViewChange={setView} />
          </div>
          {line ? (
            <Income key={`${line.folder.id}-${line.index}`} folder={line.folder} index={line.index} bill={line.bill} daily={line.daily} view={view} />
          ) : (
            <NewIncome />
          )}
        </div>
      </div>
    </Screen>
  )
}

type IncomeProps = { folder: Notebook; index: number; bill: Bill; daily: NonNullable<Bill['daily']>; view: MonthView }

/** Détail du calcul ; le TJM et les cotisations s'enregistrent à la saisie. */
function Income({ folder, index, bill, daily, view }: IncomeProps) {
  const [rate, setRate] = useState(daily.tjm ? String(daily.tjm) : '')
  const [charges, setCharges] = useState(daily.charges ? String(daily.charges) : '')
  const gross = daily.tjm * daily.days
  const save = (nextRate: string, nextCharges: string) => {
    setRate(nextRate)
    setCharges(nextCharges)
    setDailyRate(folder.id, index, nextRate, parseCharges(nextCharges))
  }

  return (
    <section className="panel" aria-label="Calcul du revenu">
      <h2>Calcul du revenu</h2>
      <div className="pair">
        <label className="form-field">
          <span className="label">TJM (€)</span>
          <input className="text-in" inputMode="decimal" placeholder="0" value={rate} onChange={(e) => save(e.target.value, charges)} />
        </label>
        <label className="form-field">
          <span className="label">Cotisations (%)</span>
          <input className="text-in" inputMode="decimal" placeholder="0" value={charges} onChange={(e) => save(rate, e.target.value)} />
        </label>
      </div>
      <dl className="sums">
        <div><dt>Jours travaillés</dt><dd>{daily.days} j</dd></div>
        <div><dt>Chiffre d'affaires HT</dt><dd>{fmtCents(gross)} €</dd></div>
        <div><dt>Cotisations estimées</dt><dd>−{fmtCents(gross - bill.value)} €</dd></div>
      </dl>
      <div className="col" style={{ gap: 4 }}>
        <span className="label">Net estimé</span>
        <b className="remaining num">{fmtCents(bill.value)} €</b>
      </div>
      <p className="notice">
        Compté dans le budget de <b>{monthLabel(view).toLowerCase()}</b>, dossier {folder.name || 'Sans titre'}.
      </p>
    </section>
  )
}

/** Aucune ligne au TJM : la créer d'ici, dans l'entité ouverte. */
function NewIncome() {
  const entity = useEntityId()
  const rows = flatten(useEntityStored())
  const [picked, setPicked] = useState('')
  const [rate, setRate] = useState('')
  const folder = rows.find((row) => row.notebook.id === picked)?.notebook ?? rows[0]?.notebook
  const bill = toBill('income', '', rate, { period: 'day' })

  return (
    <form
      className="panel"
      onSubmit={(event) => {
        event.preventDefault()
        if (bill.value <= 0) return
        if (!folder) {
          addBill(addNotebook(entity).id, bill)
          return
        }
        // Le calendrier de l'onglet CRA ne va qu'à une ligne de tout le budget : on le donne ici.
        const bills = assignCalendars(notebooksStore.get(), folder.id, [...folder.bills, bill])
        addBill(folder.id, bills[bills.length - 1])
      }}
    >
      <h2>Revenu freelance</h2>
      <p className="muted">Indique ton TJM : le revenu du mois se calculera avec les jours cochés.</p>
      <label className="form-field">
        <span className="label">TJM (€)</span>
        <input className="text-in" inputMode="decimal" placeholder="0" value={rate} onChange={(e) => setRate(e.target.value)} />
      </label>
      {rows.length > 0 && (
        <label className="form-field">
          <span className="label">Dossier</span>
          <select className="text-in" value={folder?.id} onChange={(e) => setPicked(e.target.value)}>
            <FolderOptions rows={rows} />
          </select>
        </label>
      )}
      <button type="submit" className="btn-primary" disabled={bill.value <= 0}>Ajouter au budget</button>
    </form>
  )
}
