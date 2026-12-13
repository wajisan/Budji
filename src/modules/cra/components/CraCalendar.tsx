import type { ReactNode } from 'react'
import { Segmented } from '../../../shared/ui/Segmented'
import { LeaveIcon, WorkIcon } from '../../../shared/ui/Icons'
import { useCra } from '../model/useCra'
import type { Mode, MonthView } from '../model/types'
import { Calendar } from './Calendar'
import '../cra.css'

const MODES = [
  { value: 'presence', label: <><WorkIcon size={18} /> Présence</> },
  { value: 'absence', label: <><LeaveIcon size={18} /> Congé</> },
] as const satisfies readonly { value: Mode; label: ReactNode }[]

type Props = { calendarId: string; view: MonthView; onViewChange: (view: MonthView) => void }

/** Compteur, pinceau et calendrier d'un mois ; utilisé par l'onglet CRA et par le budget. */
export function CraCalendar({ calendarId, view, onViewChange }: Props) {
  const cra = useCra(calendarId, view, onViewChange)
  return (
    <>
      <div className="col" style={{ gap: 6 }} aria-live="polite">
        <div className="big"><b>{cra.worked}</b><span>/ {cra.total} jours</span></div>
        <span className="muted">Jours travaillés sur les jours ouvrés du mois</span>
      </div>
      <Segmented label="Pinceau" value={cra.mode} options={MODES} onChange={cra.setMode} />
      <Calendar
        view={view}
        days={cra.days}
        mode={cra.mode}
        isCurrentMonth={cra.isCurrentMonth}
        blank={cra.blank}
        onShift={cra.shift}
        onToday={cra.today}
        onSweep={cra.sweep}
        onPaint={cra.paint}
      />
    </>
  )
}
