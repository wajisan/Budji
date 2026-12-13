/** Côté d'une ligne : revenu (montant positif) ou dépense (montant négatif). */
export type LedgerSide = 'income' | 'expense'

export type Bill = {
  label: string
  /** Signé : positif pour un revenu, négatif pour une dépense. */
  value: number
  /** Montant 0 uniquement : le signe ne suffit plus à dire de quel côté est la ligne. */
  kind?: LedgerSide
}

/** Carnet : un ensemble de lignes, compté ou non dans le total général. */
export type Notebook = {
  id: string
  name: string
  bills: Bill[]
  countMe: boolean
}

/** Ligne en cours d'édition : le montant reste une chaîne tant que l'utilisateur tape. */
export type DraftBill = { label: string; amount: string }
