/**
 * Paramètres d'un crédit, tels que saisis. Gardés en chaînes : c'est le format
 * historique d'Amorti dans localStorage (clé `credits`), et la saisie reste libre.
 */
export type LoanConfig = {
  /** Capital emprunté. */
  credit: string
  /** Taux annuel en %. */
  taux: string
  /** Durée en mois. */
  mois: string
  /** Mois de la première échéance, `YYYY-MM`. */
  firstDate: string
  /** Mensualité imposée (facultative) ; sinon calculée. */
  mensualiteInput: string
}

/** Épargne mise de côté pour un remboursement anticipé (simulation). */
export type SavingsPlan = {
  epargnActuelle?: string
  epargneMensuelle?: string
  /** `YYYY-MM` ; vide = à partir du mois en cours. */
  epargneDateDebut?: string
}

export type Loan = LoanConfig &
  SavingsPlan & {
    id: string
    name: string
    createdAt: string
    /** Assurance, en euros par mois, ajoutée à chaque mensualité. */
    assurance?: string
    /** Jour du mois du prélèvement (1 à 31). */
    jour?: string
    /** Entité (dossier racine du budget) qui porte le crédit. Absent : crédit d'avant les entités. */
    entity?: string
  }

/** Une ligne de l'échéancier. */
export type ScheduleRow = {
  /** Rang de l'échéance, à partir de 1. */
  mois: number
  date: Date
  interets: number
  capital: number
  total: number
  /** Capital restant dû après cette échéance. */
  restant: number
}

export type EarlyRepayment = {
  /** Rang de l'échéance où l'épargne couvre le capital restant dû. */
  mois: number
  date: Date
  /** Intérêts des échéances suivantes, évités. */
  interestSaved: number
}
