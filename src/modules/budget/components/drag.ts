import { useState, type DragEvent } from 'react'
import { dropLine, moveNotebook, orderLine, placeNotebook } from '../model/actions'
import type { LineRef } from '../model/lines'
import { notebooksStore } from '../model/storage'
import { parentCandidates } from '../model/tree'

/**
 * Glisser une ligne sur un dossier (tableau de l'aperçu ou arborescence) l'y range ; sur une autre ligne, elle prend sa place.
 * Un dossier se glisse de même sur un autre dossier, ou sur une ligne de ce dossier : il y est rangé. Lâché sur le
 * bord haut ou bas d'un autre dossier, il se range juste avant ou après lui : c'est ainsi qu'on change leur ordre.
 */

const LINE = 'application/x-budji-line'
const FOLDER = 'application/x-budji-folder'

// `dataTransfer` ne se lit qu'au dépôt : ce qu'on glisse est aussi gardé ici.
let dragged: LineRef | undefined
let draggedFolder: string | undefined

const start = (event: DragEvent, mime: string, data: string) => {
  event.stopPropagation()
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData(mime, data)
}
const end = () => {
  dragged = undefined
  draggedFolder = undefined
}

export const dragLine = (ref: LineRef) => ({
  draggable: true,
  onDragStart: (event: DragEvent) => {
    dragged = ref
    start(event, LINE, JSON.stringify(ref))
  },
  onDragEnd: end,
})

export const dragFolder = (id: string) => ({
  draggable: true,
  onDragStart: (event: DragEvent) => {
    draggedFolder = id
    start(event, FOLDER, id)
  },
  onDragEnd: end,
})

/** Le dossier glissé peut-il aller dans `folder` ? Ni en lui-même, ni dans sa descendance, ni là où il est déjà. */
function folderFits(folder: string): boolean {
  if (draggedFolder === undefined) return false
  const all = notebooksStore.get()
  if (all.find((n) => n.id === draggedFolder)?.parentId === folder) return false
  return parentCandidates(all, draggedFolder).some((item) => item.notebook.id === folder)
}

/** Range dans `folder` ce qui a été glissé. */
function dropInto(folder: string) {
  if (draggedFolder !== undefined) moveNotebook(draggedFolder, folder)
  else if (dragged) dropLine(dragged, folder)
  end()
}

type Zone = 'into' | 'before' | 'after'

/** Le dossier glissé peut-il se ranger à côté de `folder`, dans le même parent ? */
function siblingFits(folder: string): boolean {
  if (draggedFolder === undefined || draggedFolder === folder) return false
  const all = notebooksStore.get()
  const parent = all.find((n) => n.id === folder)?.parentId
  return parent !== undefined && parentCandidates(all, draggedFolder).some((item) => item.notebook.id === parent)
}

/** Zone visée : les bords d'un dossier (10 px au plus) rangent à côté, le reste range dedans. */
function zoneOf(event: DragEvent, folder: string): Zone | undefined {
  const isFolder = event.dataTransfer.types.includes(FOLDER)
  if (!isFolder) return event.dataTransfer.types.includes(LINE) && dragged !== undefined && dragged.folder !== folder ? 'into' : undefined
  const rect = event.currentTarget.getBoundingClientRect()
  const edge = Math.min(10, rect.height / 4)
  if (siblingFits(folder)) {
    if (event.clientY < rect.top + edge) return 'before'
    if (event.clientY > rect.bottom - edge) return 'after'
  }
  return folderFits(folder) ? 'into' : undefined
}

/** Attributs d'une zone de dépôt ; `data-over` la marque au survol, `data-drop` montre où un dossier se rangera. */
export function useDropTarget() {
  const [over, setOver] = useState<{ folder: string; zone: Zone }>()
  return (folder: string) => {
    const zone = over?.folder === folder ? over.zone : undefined
    return {
      'data-over': zone === 'into' || undefined,
      'data-drop': zone === 'before' || zone === 'after' ? zone : undefined,
      onDragOver: (event: DragEvent) => {
        const next = zoneOf(event, folder)
        if (!next) return
        event.preventDefault()
        event.stopPropagation()
        if (next !== zone) setOver({ folder, zone: next })
      },
      onDragLeave: (event: DragEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver((current) => (current?.folder === folder ? undefined : current))
      },
      onDrop: (event: DragEvent) => {
        const at = zoneOf(event, folder)
        if (!at) return
        event.preventDefault()
        event.stopPropagation()
        setOver(undefined)
        if (at === 'into') dropInto(folder)
        else {
          placeNotebook(draggedFolder!, folder, at)
          end()
        }
      },
    }
  }
}

/**
 * Attributs d'une ligne qui en reçoit une autre : du même dossier, elle prend sa position (`data-drop` dit
 * si elle arrive avant ou après) ; d'un autre dossier, elle est rangée dans celui-ci, comme un dossier glissé.
 */
export function useLineDrop() {
  const [over, setOver] = useState<string>()
  return (ref: LineRef) => {
    const key = `${ref.folder}:${ref.index}`
    const accepts = (event: DragEvent) =>
      (event.dataTransfer.types.includes(LINE) && dragged !== undefined && !(dragged.folder === ref.folder && dragged.index === ref.index)) ||
      (event.dataTransfer.types.includes(FOLDER) && folderFits(ref.folder))
    const side = dragged?.folder === ref.folder ? (dragged.index < ref.index ? 'after' : 'before') : 'before'
    return {
      'data-drop': over === key ? side : undefined,
      onDragOver: (event: DragEvent) => {
        if (!accepts(event)) return
        event.preventDefault()
        event.stopPropagation()
        setOver(key)
      },
      onDragLeave: (event: DragEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver((current) => (current === key ? undefined : current))
      },
      onDrop: (event: DragEvent) => {
        if (!accepts(event)) return
        event.preventDefault()
        event.stopPropagation()
        setOver(undefined)
        if (dragged?.folder === ref.folder) {
          orderLine(dragged, ref.index)
          end()
        } else dropInto(ref.folder)
      },
    }
  }
}
