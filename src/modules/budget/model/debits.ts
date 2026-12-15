import { round2 } from '../../../shared/lib/format'
import { fromKey, monthPrefix, nextBusinessDay, toKey, type DateKey, type MonthView } from '../../cra'
import type { OverviewLine } from './overview'

/** Ce qui entre et sort du compte, jour par jour. */

export type Debit = {
  /**
   * Date réelle : un jour chômé (week-end, férié) repousse au premier jour ouvré, parfois au mois suivant.
   * Absente : budget sans date, déduit en fin de mois.
   */
  date?: DateKey
  /** Jour prévu, quand un jour chômé l'a repoussé. */
  planned?: number
  line: OverviewLine
  /** Signé : positif pour un revenu. */
  amount: number
  /** Ce qu'il reste sur le mois une fois la ligne passée ; absent pour une ligne d'un autre mois que celui affiché. */
  after?: number
}

export const daysInMonth = ({ year, month }: MonthView) => new Date(year, month + 1, 0).getDate()

const dateIn = (view: MonthView, day: number): DateKey => `${monthPrefix(view)}-${String(day).padStart(2, '0')}`

/** Un montant prévu à un jour précis ; les revenus sans date, ramenés au 1er, n'en sont pas. */
const dated = (debit: Debit) => debit.date !== undefined && debit.line.bill.day !== undefined

/** Même jour, même dossier : ce qui se réunit en une ligne. */
const groupKey = (debit: Debit) => `${debit.date ?? '9999'}:${debit.line.folder.id}:${dated(debit)}`

/**
 * Par date, les budgets sans date après tout le reste. À jour égal, dossier par dossier (leurs lignes se suivent, pour
 * que le reste après un groupe tombe juste), ceux qui rapportent d'abord, et leurs revenus avant leurs dépenses.
 */
function inOrder(debits: readonly Debit[]): Debit[] {
  const groups = new Map<string, { total: number; index: number }>()
  for (const debit of debits) {
    const group = groups.get(groupKey(debit)) ?? { total: 0, index: groups.size }
    groups.set(groupKey(debit), { ...group, total: group.total + debit.amount })
  }
  const income = (amount: number) => Number(amount > 0)
  return [...debits].sort((a, b) => {
    const [ga, gb] = [groups.get(groupKey(a))!, groups.get(groupKey(b))!]
    return (a.date ?? '9999').localeCompare(b.date ?? '9999') || income(gb.total) - income(ga.total) || ga.index - gb.index || income(b.amount) - income(a.amount)
  })
}

/** Lignes d'un mois dans l'ordre où elles passent. Un revenu sans date compte dès le 1er ; une dépense sans date, en fin de mois. */
export function debitSchedule(lines: readonly OverviewLine[], view: MonthView): Debit[] {
  const days = daysInMonth(view)
  const rows = lines
    .filter((line) => line.amount !== 0)
    .map((line): Debit => {
      const { amount } = line
      if (line.bill.day === undefined) return amount > 0 ? { date: dateIn(view, 1), line, amount } : { line, amount }
      const day = Math.min(line.bill.day, days)
      const planned = dateIn(view, day)
      const date = nextBusinessDay(planned)
      return { date, ...(date !== planned ? { planned: day } : {}), line, amount }
    })
  let rest = 0
  return inOrder(rows).map((row) => {
    rest = round2(rest + row.amount)
    return { ...row, after: rest }
  })
}

/** Échéanciers du mois affiché et de ses voisins : un jour chômé fait passer une ligne d'un mois à l'autre. */
export type Schedules = { previous: Debit[]; current: Debit[]; next: Debit[] }

const elsewhere = ({ after: _after, ...debit }: Debit): Debit => debit

/** Le mois affiché, précédé des lignes du mois d'avant qu'un jour chômé y a repoussées. */
export function withCarried({ previous, current }: Schedules, view: MonthView): Debit[] {
  const prefix = monthPrefix(view)
  return [...previous.filter((d) => dated(d) && d.date!.startsWith(prefix)).map(elsewhere), ...current]
}

/** En fin de mois, la liste des prochains déborde d'au moins ce nombre de jours sur le mois suivant. */
const AHEAD = 7

/**
 * Lignes datées encore à venir, aujourd'hui compris, jusqu'à la fin du mois affiché (et au moins sept jours pour le
 * mois en cours). Un mois à venir est donné en entier ; un mois passé n'a plus rien.
 */
export function upcoming(schedules: Schedules, view: MonthView, today = new Date()): Debit[] {
  const now = toKey(today)
  const offset = todayIn(view, today)
  if (offset === Infinity) return []
  const from = offset === 0 ? dateIn(view, 1) : now
  const ahead = toKey(new Date(today.getFullYear(), today.getMonth(), today.getDate() + AHEAD))
  const end = dateIn(view, daysInMonth(view))
  const to = offset > 0 && ahead > end ? ahead : end
  return inOrder([
    // Une ligne du mois affiché reste listée même repoussée au-delà de sa fin.
    ...withCarried(schedules, view).filter((d) => dated(d) && d.date! >= from),
    ...schedules.next.filter((d) => dated(d) && d.date! <= to).map(elsewhere),
  ])
}

/** Une ligne seule, ou plusieurs lignes d'un même dossier qui passent le même jour, réunies à leur total. */
export type DebitGroup = { date?: DateKey; debits: Debit[]; amount: number; after?: number }

/** Réunit par jour et par dossier, à la place de la première ligne ; un budget sans date reste seul. */
export function groupDebits(debits: readonly Debit[]): DebitGroup[] {
  const groups = new Map<string, DebitGroup>()
  debits.forEach((debit, index) => {
    const key = dated(debit) ? groupKey(debit) : `seul:${index}`
    const group = groups.get(key)
    if (!group) {
      groups.set(key, { date: debit.date, debits: [debit], amount: debit.amount, after: debit.after })
      return
    }
    group.debits.push(debit)
    group.amount = round2(group.amount + debit.amount)
    group.after = debit.after ?? group.after
  })
  return [...groups.values()]
}

/** Total des dépenses datées : ce qui part tout seul. */
export function automaticTotal(debits: readonly Debit[]): number {
  return round2(debits.filter((d) => d.amount < 0 && d.date !== undefined).reduce((sum, d) => sum - d.amount, 0))
}

/**
 * Où en est le mois affiché : le jour d'aujourd'hui pour le mois en cours, 0 pour un mois à venir (rien n'est passé),
 * `Infinity` pour un mois passé (tout l'est).
 */
export function todayIn(view: MonthView, today = new Date()): number {
  const offset = (view.year - today.getFullYear()) * 12 + view.month - today.getMonth()
  return offset > 0 ? 0 : offset < 0 ? Infinity : today.getDate()
}

/** Prochaine dépense de la liste `upcoming`, à partir de demain : la plus grosse du premier jour qui en a une. */
export function nextDebit(debits: readonly Debit[], today = new Date()): Debit | undefined {
  const now = toKey(today)
  const coming = debits.filter((d) => d.amount < 0 && d.date !== undefined && d.date > now)
  const first = coming.reduce<DateKey | undefined>((min, d) => (min === undefined || d.date! < min ? d.date : min), undefined)
  return coming.filter((d) => d.date === first).reduce<Debit | undefined>((big, d) => (!big || d.amount < big.amount ? d : big), undefined)
}

/** Entrées et sorties datées de chaque jour du mois, en valeur absolue ; les dépenses sans date n'y sont pas. */
export type DayTotal = { income: number; expense: number; debits: Debit[] }

export function dayTotals(debits: readonly Debit[], view: MonthView): DayTotal[] {
  const prefix = monthPrefix(view)
  const totals = Array.from({ length: daysInMonth(view) }, (): DayTotal => ({ income: 0, expense: 0, debits: [] }))
  for (const debit of debits) {
    const total = debit.date?.startsWith(prefix) ? totals[fromKey(debit.date).getDate() - 1] : undefined
    if (!total) continue
    total.debits.push(debit)
    if (debit.amount > 0) total.income = round2(total.income + debit.amount)
    else total.expense = round2(total.expense - debit.amount)
  }
  return totals
}

/** Part de la plus grosse journée, adoucie (racine) : une grosse journée ressort un peu, sans écraser les autres. */
export const barScale = (amount: number, max: number) => (amount > 0 && max > 0 ? Math.sqrt(amount / max) : 0)
