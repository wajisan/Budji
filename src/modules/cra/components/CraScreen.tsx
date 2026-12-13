import { Screen } from '../../../shared/ui/Screen'
import { MAIN_CALENDAR } from '../model/calendars'
import { useMonth } from '../model/useMonth'
import { CraCalendar } from './CraCalendar'

export function CraScreen() {
  const [view, setView] = useMonth()
  return (
    <Screen title="Calendrier">
      <CraCalendar calendarId={MAIN_CALENDAR} view={view} onViewChange={setView} />
    </Screen>
  )
}
