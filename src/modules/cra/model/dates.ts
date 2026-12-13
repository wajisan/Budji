import type { DateKey, MonthView } from './types'

export function toKey(date: Date): DateKey {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function fromKey(key: DateKey): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

/** Tous les jours de `start` à `end` inclus, dans l'ordre (bornes dans n'importe quel sens). */
export function eachDay(start: DateKey, end: DateKey): DateKey[] {
  const [from, to] = start <= end ? [start, end] : [end, start]
  const days: DateKey[] = []
  const cursor = fromKey(from)
  for (let key = toKey(cursor); key <= to; key = toKey(cursor)) {
    days.push(key)
    cursor.setDate(cursor.getDate() + 1)
  }
  return days
}

/** Grille de 6 semaines commençant un lundi ; `null` pour les cases hors du mois. */
export function buildMonthCells({ year, month }: MonthView): (DateKey | null)[] {
  const lead = (new Date(year, month, 1).getDay() + 6) % 7
  const count = new Date(year, month + 1, 0).getDate()
  const cells: (DateKey | null)[] = Array.from({ length: lead }, () => null)
  for (let day = 1; day <= count; day += 1) cells.push(toKey(new Date(year, month, day)))
  while (cells.length < 42) cells.push(null)
  return cells
}

export function shiftMonth({ year, month }: MonthView, delta: number): MonthView {
  const next = new Date(year, month + delta, 1)
  return { year: next.getFullYear(), month: next.getMonth() }
}

export function currentMonth(now = new Date()): MonthView {
  return { year: now.getFullYear(), month: now.getMonth() }
}

export function sameMonth(a: MonthView, b: MonthView): boolean {
  return a.year === b.year && a.month === b.month
}

/** `YYYY-MM`, préfixe des clés de jour du mois. */
export function monthPrefix({ year, month }: MonthView): string {
  return `${year}-${String(month + 1).padStart(2, '0')}`
}

const MONTH_NAME = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })

export function monthLabel({ year, month }: MonthView): string {
  const label = MONTH_NAME.format(new Date(year, month, 1))
  return label.charAt(0).toUpperCase() + label.slice(1)
}
