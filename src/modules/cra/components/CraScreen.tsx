import type { ReactNode } from 'react'
import { Screen } from '../../../shared/ui/Screen'
import { Segmented } from '../../../shared/ui/Segmented'
import { LeaveIcon, WorkIcon } from '../../../shared/ui/Icons'
import { useCra } from '../model/useCra'
import type { Mode } from '../model/types'
import { Calendar } from './Calendar'
import '../cra.css'

const MODES = [
  { value: 'presence', label: <><WorkIcon size={18} /> Présence</> },
  { value: 'absence', label: <><LeaveIcon size={18} /> Congé</> },
] as const satisfies readonly { value: Mode; label: ReactNode }[]

export function CraScreen() {
  const cra = useCra()
  return (
    <Screen title="CRA">
      <div className="col" style={{ gap: 6 }} aria-live="polite">
        <div className="big"><b>{cra.worked}</b><span>/ {cra.total} jours</span></div>
        <span className="muted">Jours travaillés sur les jours ouvrés du mois</span>
      </div>
      <Segmented label="Pinceau" value={cra.mode} options={MODES} onChange={cra.setMode} />
      <Calendar
        view={cra.view}
        days={cra.days}
        mode={cra.mode}
        isCurrentMonth={cra.isCurrentMonth}
        blank={cra.blank}
        onShift={cra.shift}
        onToday={cra.today}
        onSweep={cra.sweep}
        onPaint={cra.paint}
      />
    </Screen>
  )
}
