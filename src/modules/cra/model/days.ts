import { businessDaysInMonth, isBusinessDay } from './businessDays'
import { eachDay, monthPrefix } from './dates'
import type { CraDays, DateKey, Mode, MonthView, StrokeOp } from './types'

/** Fonctions pures sur l'état du CRA : chaque action renvoie un nouvel état. */

const inMonth = (view: MonthView) => {
  const prefix = monthPrefix(view)
  return (key: DateKey) => key.startsWith(prefix)
}

/** Jours travaillés nets du mois (présences moins congés), sur les jours ouvrés. */
export function workedDays(days: CraDays, view: MonthView): number {
  const of = inMonth(view)
  const count = (list: readonly DateKey[]) => list.filter((key) => of(key) && isBusinessDay(key)).length
  return count(days.presence) - count(days.absences)
}

export function isMonthBlank(days: CraDays, view: MonthView): boolean {
  const of = inMonth(view)
  return !days.presence.some(of) && !days.absences.some(of)
}

/** À la première visite d'un mois, tous ses jours ouvrés sont cochés « présence ». */
export function ensureSeeded(days: CraDays, view: MonthView): CraDays {
  const prefix = monthPrefix(view)
  if (days.seeded.includes(prefix)) return days
  return { ...fillMonth(days, view), seeded: [...days.seeded, prefix] }
}

/** Remplit un mois vide, vide un mois rempli. */
export function sweepMonth(days: CraDays, view: MonthView): CraDays {
  return isMonthBlank(days, view) ? fillMonth(days, view) : emptyMonth(days, view)
}

/** Remet le mois à son état de départ : tous ses jours ouvrés travaillés, aucun congé. */
export function resetMonth(days: CraDays, view: MonthView): CraDays {
  return fillMonth(days, view)
}

function emptyMonth(days: CraDays, view: MonthView): CraDays {
  const of = inMonth(view)
  return { ...days, presence: days.presence.filter((k) => !of(k)), absences: days.absences.filter((k) => !of(k)) }
}

function fillMonth(days: CraDays, view: MonthView): CraDays {
  const emptied = emptyMonth(days, view)
  return { ...emptied, presence: emptied.presence.concat(businessDaysInMonth(view)) }
}

/** Le premier jour touché décide : s'il est déjà marqué, le trait efface, sinon il marque. */
export function strokeOpFor(days: CraDays, key: DateKey, mode: Mode): StrokeOp {
  const marked = mode === 'absence' ? days.absences.includes(key) : days.presence.includes(key) && !days.absences.includes(key)
  return marked ? 'remove' : 'add'
}

/** Applique un trait de `anchor` à `end` sur l'état de départ du trait. */
export function paintSpan(base: CraDays, anchor: DateKey, end: DateKey, op: StrokeOp, mode: Mode): CraDays {
  return eachDay(anchor, end)
    .filter(isBusinessDay)
    .reduce((days, key) => (mode === 'presence' ? paintPresence(days, key, op) : paintAbsence(days, key, op)), base)
}

function paintPresence(days: CraDays, key: DateKey, op: StrokeOp): CraDays {
  return { ...days, presence: paintDay(days.presence, key, op), absences: without(days.absences, key) }
}

function paintAbsence(days: CraDays, key: DateKey, op: StrokeOp): CraDays {
  return {
    ...days,
    absences: paintDay(days.absences, key, op),
    presence: op === 'add' ? paintDay(days.presence, key, 'add') : days.presence,
  }
}

function paintDay(list: readonly DateKey[], key: DateKey, op: StrokeOp): DateKey[] {
  if (op === 'remove') return without(list, key)
  return list.includes(key) ? [...list] : [...list, key]
}

function without(list: readonly DateKey[], key: DateKey): DateKey[] {
  return list.filter((day) => day !== key)
}
