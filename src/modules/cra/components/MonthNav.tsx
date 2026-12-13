import { ChevronLeft, ChevronRight, FillIcon, SweepIcon, TodayIcon } from '../../../shared/ui/Icons'

type Props = {
  label: string
  isCurrentMonth: boolean
  blank: boolean
  onPrev: () => void
  onNext: () => void
  onToday: () => void
  onSweep: () => void
}

export function MonthNav({ label, isCurrentMonth, blank, onPrev, onNext, onToday, onSweep }: Props) {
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
      <button type="button" className="icon-btn" aria-label={blank ? 'Remplir le mois' : 'Vider le mois'} onClick={onSweep}>
        {blank ? <FillIcon size={20} /> : <SweepIcon size={20} />}
      </button>
    </div>
  )
}
