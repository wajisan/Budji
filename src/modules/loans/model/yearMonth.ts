/**
 * Mois au format `YYYY-MM` (stockage JSON, `<input type="month">`).
 * Les échéances tombent le 10 du mois.
 */
export const INSTALLMENT_DAY = 10

const YEAR_MONTH = /^(\d{4})-(\d{2})$/

export function parseYearMonth(value: string): { year: number; month: number } | null {
  const match = value.trim().match(YEAR_MONTH)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  if (month < 1 || month > 12 || year < 1900 || year > 2200) return null
  return { year, month }
}

/** Premier jour du mois, heure locale. */
export function yearMonthStart(value: string): Date | null {
  const p = parseYearMonth(value)
  return p ? new Date(p.year, p.month - 1, 1) : null
}

/** Date de la première échéance. */
export function yearMonthInstallment(value: string): Date | null {
  const p = parseYearMonth(value)
  return p ? new Date(p.year, p.month - 1, INSTALLMENT_DAY) : null
}

export function isSameMonth(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth()
}

/** Nombre de mois de `from` à `to` (négatif si `to` est avant). */
export function monthsBetween(from: Date, to: Date): number {
  return (to.getFullYear() - from.getFullYear()) * 12 + (to.getMonth() - from.getMonth())
}

const MONTH_YEAR = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' })
const SHORT = new Intl.DateTimeFormat('fr-FR', { month: '2-digit', year: 'numeric' })

/** « mars 2027 » */
export const fmtMonthYear = (date: Date) => MONTH_YEAR.format(date)
/** « 03/2027 » */
export const fmtShortMonth = (date: Date) => SHORT.format(date)
