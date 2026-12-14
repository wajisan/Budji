import { useCra } from '../model/useCra'
import type { MonthView } from '../model/types'
import { Calendar } from './Calendar'
import '../cra.css'

type Props = { calendarId: string; view: MonthView; onViewChange: (view: MonthView) => void }

/** Compteur et calendrier d'un mois ; tous les jours ouvrés sont travaillés, un clic raye un jour. */
export function CraCalendar({ calendarId, view, onViewChange }: Props) {
  const cra = useCra(calendarId, view, onViewChange)
  return (
    <>
      <div className="col" style={{ gap: 6 }} aria-live="polite">
        <div className="big"><b>{cra.worked}</b><span>/ {cra.total} jours</span></div>
        <span className="muted">Touche un jour pour le rayer (congé), encore une fois pour le rétablir.</span>
      </div>
      <Calendar
        view={view}
        days={cra.days}
        mode={cra.mode}
        isCurrentMonth={cra.isCurrentMonth}
        canReset={cra.worked !== cra.total}
        onShift={cra.shift}
        onToday={cra.today}
        onReset={cra.reset}
        onPaint={cra.paint}
      />
    </>
  )
}
