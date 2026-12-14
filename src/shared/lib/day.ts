/** Jour du mois saisi : entier de 1 à 31, sinon aucun. */
export function parseDay(input: string | number | undefined): number | undefined {
  const n = Number(input)
  return Number.isInteger(n) && n >= 1 && n <= 31 ? n : undefined
}

/** Une saisie vide est permise (le jour est facultatif) ; sinon il faut un jour de 1 à 31. */
export const isDayValid = (input: string | undefined) => !input?.trim() || parseDay(input) !== undefined

export const DAY_ERROR = 'Le jour doit être un nombre de 1 à 31.'
