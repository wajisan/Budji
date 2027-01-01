import { round2 } from '../../../shared/lib/format'
import { newId } from '../../../shared/lib/ids'
import type { Bill, Notebook } from './types'

/**
 * Lignes en pourcentage d'une autre (`share`) : leur montant suit celui de la ligne d'origine, désignée par un
 * identifiant qu'elle ne reçoit qu'à ce moment-là (`identify`). Le côté de la ligne (`kind`) donne le signe.
 * Ce fichier sert aussi au serveur (MCP) : ni React ni stockage ici.
 */

/** Pourcentage saisi, strictement positif ; il peut dépasser 100. */
export function parsePercent(input: string | number | undefined): number | undefined {
  const n = round2(Number(String(input ?? '').replace(/[\s%]/g, '').replace(',', '.')))
  return Number.isFinite(n) && n > 0 ? n : undefined
}

export const shareAmount = (source: number, percent: number) => round2((Math.abs(source) * percent) / 100)

/** Toutes les lignes désignables, par identifiant. */
function sources(all: readonly Notebook[]): Map<string, Bill> {
  return new Map(all.flatMap((n) => n.bills.flatMap((bill): [string, Bill][] => (bill.id ? [[bill.id, bill]] : []))))
}

/** Chiffre les pourcentages ; les TJM et les crédits doivent déjà l'être. Une origine absente ou une boucle donne 0. */
export function resolveShares(all: Notebook[]): Notebook[] {
  if (!all.some((n) => n.bills.some((bill) => bill.share))) return all
  const byId = sources(all)
  const amountOf = (bill: Bill, seen: readonly Bill[]): number => {
    if (!bill.share) return Math.abs(bill.value)
    const source = byId.get(bill.share.of)
    return source && !seen.includes(source) ? shareAmount(amountOf(source, [...seen, source]), bill.share.percent) : 0
  }
  return all.map((n) => {
    if (!n.bills.some((bill) => bill.share)) return n
    return {
      ...n,
      bills: n.bills.map((bill) => {
        if (!bill.share) return bill
        const { share, ...rest } = bill
        const amount = amountOf(bill, [bill])
        const source = byId.get(share.of)
        return {
          ...rest,
          value: amount === 0 ? 0 : bill.kind === 'income' ? amount : -amount,
          part: { percent: share.percent, ...(source ? { source: source.label || (source.daily ? 'Freelance' : 'Sans libellé') } : {}) },
        }
      }),
    }
  })
}

/** Lignes du dossier dont celle à la position `index` peut prendre une part : ni elle-même, ni celles qui en dépendent. */
export function shareSources(all: readonly Notebook[], folder: Notebook, index?: number): number[] {
  const byId = sources(all)
  const self = index === undefined ? undefined : folder.bills[index]
  const dependsOnSelf = (bill: Bill): boolean => {
    const seen = new Set<Bill>()
    for (let current: Bill | undefined = bill; current && !seen.has(current); current = current.share && byId.get(current.share.of)) {
      if (current === self) return true
      seen.add(current)
    }
    return false
  }
  return folder.bills.flatMap((bill, i) => (self && dependsOnSelf(bill) ? [] : [i]))
}

/** Origine choisie dans le formulaire : l'identifiant de la ligne, ou sa position tant qu'elle n'en a pas. */
export const sourceKey = (bill: Bill, index: number) => bill.id ?? `#${index}`

/** Traduit cette origine en identifiant, en le donnant au besoin à la ligne. */
export function identify(all: Notebook[], folder: string, key: string): { all: Notebook[]; id: string } {
  if (!key.startsWith('#')) return { all, id: key }
  const index = Number(key.slice(1))
  const bill = all.find((n) => n.id === folder)?.bills[index]
  if (!bill || bill.id) return { all, id: bill?.id ?? '' }
  const id = newId('line')
  return { id, all: all.map((n) => (n.id === folder ? { ...n, bills: n.bills.map((b, i) => (i === index ? { ...b, id } : b)) } : n)) }
}
