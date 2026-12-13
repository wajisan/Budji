/** Côté d'une ligne : revenu (montant positif) ou dépense (montant négatif). */
export type LedgerSide = 'income' | 'expense'

export type Bill = {
  label: string
  /** Signé : positif pour un revenu, négatif pour une dépense. */
  value: number
  /** Montant 0 uniquement : le signe ne suffit plus à dire de quel côté est la ligne. */
  kind?: LedgerSide
  /** Bloc d'affichage (« Courantes », « Salaire »…). Absent : sans catégorie. */
  category?: string
  /** `year` : montant annuel, compté au douzième. `day` : TJM. Absent : mensuel. */
  period?: 'year' | 'day'
  /** Ligne au TJM : calendrier du CRA qui donne ses jours travaillés. */
  calendar?: string
  /** Ligne au TJM : part retirée du chiffre d'affaires, en %. */
  charges?: number
  /** Détail du calcul d'une ligne au TJM pour un mois donné (`resolveMonth`), jamais enregistré. */
  daily?: { tjm: number; days: number; charges: number; calendar: string }
}

/** Carnet, ou dossier : des lignes et, par leur `parentId`, des sous-dossiers. */
export type Notebook = {
  id: string
  name: string
  bills: Bill[]
  /** Compté dans le total du dossier parent (ou dans le total général pour une racine). */
  countMe: boolean
  parentId?: string
}

/** Ligne en cours d'édition : le montant reste une chaîne tant que l'utilisateur tape. */
export type DraftBill = {
  label: string
  /** Montant, ou TJM si `period` vaut `day`. */
  amount: string
  category?: string
  period?: Bill['period']
  calendar?: string
  charges?: string
}
