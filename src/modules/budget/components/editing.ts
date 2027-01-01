import type { LineType } from '../model/types'

/** Ce qui est ouvert en édition : une seule ligne (nouvelle, de la sorte `add`, sans `index`), ou le dossier lui-même. */
export type Editing = { id: string; mode: 'line'; index?: number; add?: LineType; transfer?: boolean; share?: boolean } | { id: string; mode: 'folder' } | null
