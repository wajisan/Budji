import { fromKey, toKey } from './dates'
import { isHoliday } from './holidays'
import type { DateKey, MonthView } from './types'

export function isWeekend(key: DateKey): boolean {
  const day = fromKey(key).getDay()
  return day === 0 || day === 6
}

/** Jour ouvré : ni week-end, ni jour férié français. */
export function isBusinessDay(key: DateKey): boolean {
  return !isWeekend(key) && !isHoliday(key)
}

/** Ce jour s'il est ouvré, sinon le premier jour ouvré qui suit. */
export function nextBusinessDay(key: DateKey): DateKey {
  const cursor = fromKey(key)
  while (!isBusinessDay(toKey(cursor))) cursor.setDate(cursor.getDate() + 1)
  return toKey(cursor)
}

export function businessDaysInMonth({ year, month }: MonthView): DateKey[] {
  const total = new Date(year, month + 1, 0).getDate()
  const days: DateKey[] = []
  for (let day = 1; day <= total; day += 1) {
    const key = toKey(new Date(year, month, day))
    if (isBusinessDay(key)) days.push(key)
  }
  return days
}
