import { ChevronLeft, ChevronRight, FillIcon, TodayIcon } from '../../../shared/ui/Icons'

type Props = {
  label: string
  isCurrentMonth: boolean
  canReset: boolean
  onPrev: () => void
  onNext: () => void
  onToday: () => void
  onReset: () => void
}

export function MonthNav({ label, isCurrentMonth, canReset, onPrev, onNext, onToday, onReset }: Props) {
  return (
    <div className="month-nav">
      <button type="button" className="icon-btn" aria-label="Mois en cours" onClick={onToday} disabled={isCurrentMonth} data-hidden={isCurrentMonth || undefined}>
        <TodayIcon size={20} />
      </button>
      <button type="button" className="icon-btn" aria-label="Mois précédent" onClick={onPrev}>
        <ChevronLeft />
      </button>
      <span className="month-label">{label}</span>
      <button type="button" className="icon-btn" aria-label="Mois suivant" onClick={onNext}>
        <ChevronRight />
      </button>
      <button type="button" className="icon-btn" aria-label="Tout le mois travaillé" title="Tout le mois travaillé" onClick={onReset} disabled={!canReset} data-hidden={!canReset || undefined}>
        <FillIcon size={20} />
      </button>
    </div>
  )
}
