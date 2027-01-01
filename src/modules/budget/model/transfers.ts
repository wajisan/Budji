import { newId } from '../../../shared/lib/ids'
import type { LineRef } from './lines'
import { rootOf } from './tree'
import type { Bill, Notebook } from './types'

/**
 * Virements entre entités : deux lignes qui partagent un identifiant `transfer`, une dépense dans l'entité qui
 * envoie, le revenu opposé dans celle qui reçoit. Libellé, montant et jour restent les mêmes des deux côtés ;
 * supprimer une moitié supprime l'autre.
 */

type Found = LineRef & { bill: Bill; root: string }

/** Les moitiés d'un virement, où qu'elles soient. */
function halves(all: readonly Notebook[], id: string): Found[] {
  return all.flatMap((n) =>
    n.bills.flatMap((bill, index) => (bill.transfer === id ? [{ folder: n.id, index, bill, root: rootOf(all, n.id) }] : [])),
  )
}

/** L'autre moitié d'un virement, vue de l'entité `root`. */
export function peerOf(all: readonly Notebook[], id: string | undefined, root: string): Found | undefined {
  return id ? halves(all, id).find((half) => half.root !== root) : undefined
}

/** La moitié d'en face : même libellé et même jour, montant opposé. */
export function mirror(bill: Bill, id: string): Bill {
  const value = -bill.value
  const other: Bill = { label: bill.label, value, transfer: id }
  if (value === 0) other.kind = bill.value === 0 && bill.kind === 'income' ? 'expense' : 'income'
  if (bill.day) other.day = bill.day
  // Un pourcentage l'est des deux côtés : la même part, de la même ligne.
  if (bill.share) other.share = bill.share
  return other
}

/** Dossiers où l'on peut envoyer l'autre moitié : ceux des autres entités. */
export const peerFits = (all: readonly Notebook[], folder: string, peer: string) =>
  all.some((n) => n.id === peer) && rootOf(all, peer) !== rootOf(all, folder)

/**
 * Accorde l'autre moitié d'une ligne tout juste enregistrée dans `folder` : créée, mise à jour ou déplacée dans `peer`,
 * ou retirée si `peer` est vide. `bill.transfer` est l'identifiant du virement (l'ancien, s'il faut le retirer).
 */
export function linkTransfer(all: Notebook[], folder: string, bill: Bill, peer: string | undefined): Notebook[] {
  const root = rootOf(all, folder)
  const current = peerOf(all, bill.transfer, root)
  const target = peer && bill.transfer && peerFits(all, folder, peer) ? peer : undefined
  if (!target) return current ? all.map((n) => (n.id === current.folder ? { ...n, bills: n.bills.filter((_, i) => i !== current.index) } : n)) : all
  // L'identifiant de l'autre moitié reste : des pourcentages peuvent en dépendre.
  const other = { ...mirror(bill, bill.transfer!), ...(current?.bill.id ? { id: current.bill.id } : {}) }
  return all.map((n) => {
    if (current && n.id === current.folder && n.id === target) return { ...n, bills: n.bills.map((b, i) => (i === current.index ? other : b)) }
    let bills = n.bills
    if (current && n.id === current.folder) bills = bills.filter((_, i) => i !== current.index)
    if (n.id === target) bills = [other, ...bills]
    return bills === n.bills ? n : { ...n, bills }
  })
}

/** Identifiant d'un nouveau virement. */
export const newTransferId = () => newId('transfer')

/** Après une suppression : un virement qui a perdu une moitié perd aussi l'autre. */
export function dropOrphanTransfers(before: readonly Notebook[], after: Notebook[]): Notebook[] {
  const count = (all: readonly Notebook[]) => {
    const seen = new Map<string, number>()
    for (const n of all) for (const bill of n.bills) if (bill.transfer) seen.set(bill.transfer, (seen.get(bill.transfer) ?? 0) + 1)
    return seen
  }
  const was = count(before)
  const now = count(after)
  const orphans = new Set([...now].filter(([id, n]) => n === 1 && (was.get(id) ?? 0) > 1).map(([id]) => id))
  if (orphans.size === 0) return after
  return after.map((n) => (n.bills.some((bill) => bill.transfer && orphans.has(bill.transfer)) ? { ...n, bills: n.bills.filter((bill) => !bill.transfer || !orphans.has(bill.transfer)) } : n))
}

/** Les lignes désignées et l'autre moitié de celles qui sont des virements. */
export function withPeers(all: readonly Notebook[], refs: readonly LineRef[]): LineRef[] {
  const out = [...refs]
  for (const ref of refs) {
    const bill = all.find((n) => n.id === ref.folder)?.bills[ref.index]
    const peer = peerOf(all, bill?.transfer, rootOf(all, ref.folder))
    if (peer && !out.some((r) => r.folder === peer.folder && r.index === peer.index)) out.push({ folder: peer.folder, index: peer.index })
  }
  return out
}

/** Phrase ajoutée à une confirmation de suppression qui touche des virements. */
export function transferNote(all: readonly Notebook[], refs: readonly LineRef[]): string {
  const touched = refs.some((ref) => all.find((n) => n.id === ref.folder)?.bills[ref.index]?.transfer)
  return touched ? ' Les virements sont aussi retirés de l’autre entité.' : ''
}
