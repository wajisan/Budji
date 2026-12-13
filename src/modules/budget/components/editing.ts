import type { LineType } from '../model/types'

/** Ce qui est ouvert en édition : les lignes d'un dossier (avec une ligne neuve de la sorte `add`), ou le dossier lui-même. */
export type Editing = { id: string; mode: 'lines'; add?: LineType } | { id: string; mode: 'folder' } | null
