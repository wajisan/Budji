import { useState } from 'react'
import { Segmented } from '../../../shared/ui/Segmented'
import { CraCalendar, type MonthView } from '../../cra'
import type { Notebook } from '../model/types'

type Props = { folder: Notebook; view: MonthView; onViewChange: (view: MonthView) => void }

/** Calendrier des lignes au TJM d'un carnet (déjà chiffré pour le mois). */
export function FolderCalendar({ folder, view, onViewChange }: Props) {
  const lines = folder.bills.flatMap((bill) => (bill.daily ? [{ label: bill.label || 'Freelance', calendar: bill.daily.calendar }] : []))
  const [chosen, setChosen] = useState(lines[0]?.calendar)
  const calendar = lines.some((line) => line.calendar === chosen) ? chosen : lines[0]?.calendar
  if (!calendar) return null

  return (
    <div className="folder-calendar">
      {lines.length > 1 && (
        <Segmented label="Ligne freelance" value={calendar} options={lines.map((line) => ({ value: line.calendar, label: line.label }))} onChange={setChosen} />
      )}
      <CraCalendar key={calendar} calendarId={calendar} view={view} onViewChange={onViewChange} />
    </div>
  )
}
