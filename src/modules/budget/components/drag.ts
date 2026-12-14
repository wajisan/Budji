import { useState, type DragEvent } from 'react'
import { dropLine, orderLine } from '../model/actions'
import type { LineRef } from '../model/lines'

/** Glisser une ligne sur un dossier (tableau de l'aperçu ou arborescence) l'y range ; sur une autre ligne, elle prend sa place. */

const MIME = 'application/x-budji-line'

// `dataTransfer` ne se lit qu'au dépôt : la ligne en cours de glissement est aussi gardée ici.
let dragged: LineRef | undefined

export const dragLine = (ref: LineRef) => ({
  draggable: true,
  onDragStart: (event: DragEvent) => {
    dragged = ref
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData(MIME, JSON.stringify(ref))
  },
  onDragEnd: () => {
    dragged = undefined
  },
})

/** Attributs d'une zone de dépôt ; `data-over` la marque au survol. */
export function useDropTarget() {
  const [over, setOver] = useState<string>()
  return (folder: string) => {
    const accepts = (event: DragEvent) => event.dataTransfer.types.includes(MIME) && dragged?.folder !== folder
    return {
      'data-over': over === folder || undefined,
      onDragOver: (event: DragEvent) => {
        if (!accepts(event)) return
        event.preventDefault()
        event.stopPropagation()
        setOver(folder)
      },
      onDragLeave: (event: DragEvent) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setOver((current) => (current === folder ? undefined : current))
      },
      onDrop: (event: DragEvent) => {
        if (!accepts(event)) return
        event.preventDefault()
        event.stopPropagation()
        setOver(undefined)
        if (dragged) dropLine(dragged, folder)
        dragged = undefined
      },
    }
  }
}

/**
 * Attributs d'une ligne qui en reçoit une autre : du même dossier, elle prend sa position (`data-drop` dit
 * si elle arrive avant ou après) ; d'un autre dossier, elle est rangée dans celui-ci.
 */
export function useLineDrop() {
  const [over, setOver] = useState<string>()
  return (ref: LineRef) => {
    const key = `${ref.folder}:${ref.index}`
    const accepts = (event: DragEvent) =>
      event.dataTransfer.types.includes(MIME) && dragged !== undefined && !(dragged.folder === ref.folder && dragged.index === ref.index)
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
        if (dragged?.folder === ref.folder) orderLine(dragged, ref.index)
        else if (dragged) dropLine(dragged, ref.folder)
        dragged = undefined
      },
    }
  }
}
