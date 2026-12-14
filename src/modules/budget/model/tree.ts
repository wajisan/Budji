import { round2 } from '../../../shared/lib/format'
import { balance, sideTotal } from './bills'
import type { LedgerSide, Notebook } from './types'

/** Arborescence des dossiers : total d'un dossier = ses lignes + les totaux de ses sous-dossiers comptés. */

export function childrenOf(all: readonly Notebook[], parentId: string | undefined): Notebook[] {
  return all.filter((n) => n.parentId === parentId)
}

export function folderTotal(all: readonly Notebook[], folder: Notebook): number {
  const nested = childrenOf(all, folder.id).filter((n) => n.countMe)
  return round2(nested.reduce((sum, child) => sum + folderTotal(all, child), balance(folder.bills)))
}

/** Revenus ou dépenses d'un dossier, sous-dossiers comptés compris. */
export function folderSideTotal(all: readonly Notebook[], folder: Notebook, side: LedgerSide): number {
  const nested = childrenOf(all, folder.id).filter((n) => n.countMe)
  return round2(nested.reduce((sum, child) => sum + folderSideTotal(all, child, side), sideTotal(folder.bills, side)))
}

/** Total des racines comptées. */
export function grandTotal(all: readonly Notebook[]): number {
  return round2(childrenOf(all, undefined).filter((n) => n.countMe).reduce((sum, n) => sum + folderTotal(all, n), 0))
}

/** Dossiers dans l'ordre d'affichage (chaque parent suivi de ses enfants), avec leur profondeur. */
export function flatten(all: readonly Notebook[], parentId?: string, depth = 0): { notebook: Notebook; depth: number }[] {
  return childrenOf(all, parentId).flatMap((notebook) => [{ notebook, depth }, ...flatten(all, notebook.id, depth + 1)])
}

/** Une entité (dossier racine) : sa racine, en premier, et tout ce qu'elle contient. Vide si `rootId` n'est pas une racine. */
export function entityOf(all: readonly Notebook[], rootId: string): Notebook[] {
  const root = all.find((n) => n.id === rootId && n.parentId === undefined)
  return root ? [root, ...flatten(all, root.id).map((item) => item.notebook)] : []
}

/** Racine (entité) d'un dossier. */
export function rootOf(all: readonly Notebook[], id: string): string {
  const byId = new Map(all.map((n) => [n.id, n]))
  let current = byId.get(id)
  while (current?.parentId !== undefined && byId.has(current.parentId)) current = byId.get(current.parentId)
  return current?.id ?? id
}

/** Chemin d'un dossier, de sa racine jusqu'à lui (noms vides : « Sans titre »), ex. « Pro / Missions ». */
export function folderTrail(all: readonly Notebook[], id: string): string {
  const byId = new Map(all.map((n) => [n.id, n]))
  const names: string[] = []
  const seen = new Set<string>()
  for (let current = byId.get(id); current && !seen.has(current.id); current = current.parentId ? byId.get(current.parentId) : undefined) {
    seen.add(current.id)
    names.unshift(current.name || 'Sans titre')
  }
  return names.join(' / ')
}

/** Parents possibles : tout sauf le dossier lui-même et sa descendance. */
export function parentCandidates(all: readonly Notebook[], id: string): { notebook: Notebook; depth: number }[] {
  const own = new Set([id, ...flatten(all, id).map((item) => item.notebook.id)])
  return flatten(all).filter((item) => !own.has(item.notebook.id))
}

export function reparent(all: Notebook[], id: string, parentId: string | undefined): Notebook[] {
  if (parentId !== undefined && !parentCandidates(all, id).some((item) => item.notebook.id === parentId)) return all
  return all.map((n) => (n.id === id ? withParent(n, parentId) : n))
}

/**
 * Range le dossier `id` juste avant ou après `target`, dans le même parent que lui : ordre et rangement d'un coup.
 * L'ordre des frères est celui du tableau. Rien ne change si `target` est une entité ou dans la descendance de `id`.
 */
export function placeFolder(all: Notebook[], id: string, target: string, side: 'before' | 'after'): Notebook[] {
  const anchor = all.find((n) => n.id === target)
  const moved = all.find((n) => n.id === id)
  if (!anchor || !moved || id === target || anchor.parentId === undefined) return all
  if (!parentCandidates(all, id).some((item) => item.notebook.id === anchor.parentId)) return all
  const rest = all.filter((n) => n.id !== id)
  const at = rest.indexOf(anchor) + (side === 'after' ? 1 : 0)
  return [...rest.slice(0, at), withParent(moved, anchor.parentId), ...rest.slice(at)]
}

/** Dossiers et toute leur descendance. */
export function subtreeIds(all: readonly Notebook[], ids: Iterable<string>): Set<string> {
  const gone = new Set(ids)
  for (const id of [...gone]) for (const { notebook } of flatten(all, id)) gone.add(notebook.id)
  return gone
}

/**
 * Ce qu'une suppression emporte : les dossiers choisis et toute leur descendance, leurs lignes, et les lignes
 * choisies à part (une ligne déjà dans un dossier supprimé n'est comptée qu'une fois).
 */
export function removalCount(
  all: readonly Notebook[],
  lines: readonly { folder: string; index: number }[],
  folders: Iterable<string>,
): { folders: number; lines: number } {
  const gone = subtreeIds(all, folders)
  const inFolders = all.filter((n) => gone.has(n.id)).reduce((sum, n) => sum + n.bills.length, 0)
  return { folders: gone.size, lines: inFolders + lines.filter((ref) => !gone.has(ref.folder)).length }
}

/** Phrase de confirmation : « 2 dossiers et 7 lignes ». */
export function removalText({ folders, lines }: { folders: number; lines: number }): string {
  const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`
  return [folders > 0 && plural(folders, 'dossier'), (lines > 0 || folders === 0) && plural(lines, 'ligne')].filter(Boolean).join(' et ')
}

/** Supprime des dossiers avec leurs lignes et toute leur descendance. */
export function removeFolders(all: Notebook[], ids: Iterable<string>): Notebook[] {
  const gone = subtreeIds(all, ids)
  return gone.size === 0 ? all : all.filter((n) => !gone.has(n.id))
}

function withParent(notebook: Notebook, parentId: string | undefined): Notebook {
  const { parentId: _previous, ...rest } = notebook
  return parentId === undefined ? rest : { ...rest, parentId }
}
