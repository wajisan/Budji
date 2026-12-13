import { ChevronLeft, ChevronRight } from '../../../shared/ui/Icons'
import { monthLabel, shiftMonth, type MonthView } from '../../cra'

/** Mois sur lequel les lignes au TJM sont chiffrées. */
export function MonthPicker({ view, onChange }: { view: MonthView; onChange: (view: MonthView) => void }) {
  return (
    <div className="month-picker">
      <button type="button" className="icon-btn" aria-label="Mois précédent" onClick={() => onChange(shiftMonth(view, -1))}>
        <ChevronLeft />
      </button>
      <span aria-live="polite">{monthLabel(view)}</span>
      <button type="button" className="icon-btn" aria-label="Mois suivant" onClick={() => onChange(shiftMonth(view, 1))}>
        <ChevronRight />
      </button>
    </div>
  )
}
