import { Sheet } from '../../../shared/ui/Sheet'
import type { MonthView } from '../../cra'
import type { Notebook } from '../model/types'
import { FolderCalendar } from './FolderCalendar'

type Props = { folder: Notebook; view: MonthView; onViewChange: (view: MonthView) => void; onClose: () => void }

export function CalendarSheet({ folder, view, onViewChange, onClose }: Props) {
  return (
    <Sheet title="Calendrier" onClose={onClose}>
      <span className="muted">{folder.name}</span>
      <FolderCalendar folder={folder} view={view} onViewChange={onViewChange} />
    </Sheet>
  )
}
