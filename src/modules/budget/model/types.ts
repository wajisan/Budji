import type { EntityColor } from './colors'

/** Côté d'une ligne : revenu (montant positif) ou dépense (montant négatif). */
export type LedgerSide = 'income' | 'expense'

/** Tout est mensuel : une ligne est un montant par mois, un TJM ou la mensualité d'un crédit. */
export type Bill = {
  /** Seulement sur une ligne dont une autre prend un pourcentage (`model/shares.ts`). */
  id?: string
  label: string
  /** Signé : positif pour un revenu, négatif pour une dépense. */
  value: number
  /** Montant 0 uniquement : le signe ne suffit plus à dire de quel côté est la ligne. */
  kind?: LedgerSide
  /** Ancienne catégorie : plus affichée, gardée telle quelle pour ne rien perdre. */
  category?: string
  /** `day` : TJM. `loan` : mensualité d'un crédit. Absent : montant mensuel. */
  period?: 'day' | 'loan'
  /** Jour du mois où la ligne tombe (1 à 31). Absent : budget sans date. */
  day?: number
  /** Ligne liée : identifiant du crédit dans le module Crédits. */
  loan?: string
  /**
   * Virement entre deux entités : identifiant partagé par ses deux moitiés, une dépense dans l'une et le revenu
   * opposé dans l'autre (`model/transfers.ts` les garde accordées).
   */
  transfer?: string
  /** Pourcentage d'une autre ligne (`of` : son `id`) ; `value` vaut alors 0 et `kind` donne le côté. */
  share?: { of: string; percent: number }
  /** Ligne au TJM : calendrier du CRA qui donne ses jours travaillés. */
  calendar?: string
  /** Ligne au TJM : part retirée du chiffre d'affaires, en %. Gardée, plus saisie ni déduite pour l'instant. */
  charges?: number
  /** Détail du calcul d'une ligne au TJM pour un mois donné (`resolveMonth`), jamais enregistré. */
  daily?: { tjm: number; days: number; calendar: string }
  /** Crédit d'une ligne liée pour un mois donné (`resolveMonth`) ; `name` absent s'il a été supprimé. Jamais enregistré. */
  linked?: { id: string; name?: string }
  /** Pourcentage chiffré pour un mois donné (`resolveMonth`) ; `source` absent si la ligne d'origine a été supprimée. Jamais enregistré. */
  part?: { percent: number; source?: string }
}

/** Carnet, ou dossier : des lignes et, par leur `parentId`, des sous-dossiers. */
export type Notebook = {
  id: string
  name: string
  bills: Bill[]
  /** Compté dans le total du dossier parent (ou dans le total général pour une racine). */
  countMe: boolean
  parentId?: string
  /** Entité (racine) : couleur de fond de son icône. */
  color?: EntityColor
}

/** Sorte de ligne choisie à la saisie. */
export type LineType = 'expense' | 'income' | 'day' | 'loan'

/** Ligne en cours d'édition : le montant reste une chaîne tant que l'utilisateur tape. */
export type DraftBill = {
  id?: string
  type: LineType
  label: string
  /** Montant, toujours positif (la sorte donne le signe), ou TJM pour `day`. */
  amount: string
  category?: string
  calendar?: string
  charges?: string
  loan?: string
  day?: string
  /** Revenu ou dépense : dossier d'une autre entité qui porte l'autre moitié du virement ; vide, aucun virement. */
  peer?: string
  /** Revenu ou dépense en pourcentage d'une autre ligne (`source` : voir `sourceKey`) ; `amount` est alors ignoré. */
  share?: { percent: string; source: string }
}
