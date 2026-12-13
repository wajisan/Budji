import { useState, type DragEvent } from 'react'
import { dropLine } from '../model/actions'
import type { LineRef } from '../model/lines'

/** Glisser une ligne sur un dossier (tableau de l'aperçu ou arborescence) l'y range. */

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
