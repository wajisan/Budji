/** Jour au format `YYYY-MM-DD`. */
export type DateKey = string

/** Mois affiché ; `month` de 0 à 11, comme `Date`. */
export type MonthView = { year: number; month: number }

/** Pinceau du calendrier : présence (jour travaillé) ou congé. */
export type Mode = 'presence' | 'absence'

/** Un trait de pinceau ajoute ou retire selon l'état du premier jour touché. */
export type StrokeOp = 'add' | 'remove'

/** État persistant du CRA. */
export type CraDays = {
  /** Jours travaillés. */
  presence: DateKey[]
  /** Jours de congé (restent aussi dans `presence`, le compteur les retire). */
  absences: DateKey[]
  /** Mois `YYYY-MM` déjà pré-remplis avec leurs jours ouvrés. */
  seeded: string[]
}

/**
 * Tout ce qui est stocké sous la clé `cranr` : le calendrier principal à la racine (format
 * historique) et, à côté, ceux des autres lignes freelance du budget.
 */
export type CraState = CraDays & { others?: Record<string, CraDays> }
