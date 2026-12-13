import { parseAmount } from './parse'
import type { LoanConfig } from './types'
import { parseYearMonth } from './yearMonth'

export const MAX_MONTHS = 600

export type Validation = { ok: true } | { ok: false; message: string }

/** Vérifie qu'un échéancier peut être calculé ; le message dit quoi corriger. */
export function validateLoanConfig(config: LoanConfig): Validation {
  const credit = parseAmount(config.credit)
  if (!Number.isFinite(credit) || credit <= 0) return fail('Le montant du crédit doit être un nombre strictement positif.')

  const taux = parseAmount(config.taux)
  if (!Number.isFinite(taux) || taux < 0) return fail('Le taux annuel doit être un nombre positif ou zéro.')

  const mois = Number(config.mois.trim())
  if (!Number.isInteger(mois) || mois < 1 || mois > MAX_MONTHS) return fail(`La durée doit être un nombre entier de mois, entre 1 et ${MAX_MONTHS}.`)

  if (!parseYearMonth(config.firstDate)) return fail('Choisissez le mois de la première mensualité.')

  if (config.mensualiteInput.trim() !== '') {
    const mensualite = parseAmount(config.mensualiteInput)
    if (!Number.isFinite(mensualite) || mensualite <= 0) return fail('La mensualité doit être un nombre strictement positif, ou laissez le champ vide.')
  }
  return { ok: true }
}

const fail = (message: string): Validation => ({ ok: false, message })
