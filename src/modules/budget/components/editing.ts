import type { LedgerSide } from '../model/types'

/** Ce qui est ouvert en édition : un dossier (`side: null`), ou un de ses côtés. */
export type Editing = { id: string; side: LedgerSide | null; category?: string } | null
