const euro = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })
const euroCents = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const euroRound = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 })

/** 1 234 ou 1 234,50 : des centimes seulement quand il y en a. */
export const fmtAmount = (n: number) => (Number.isInteger(round2(n)) ? euro : euroCents).format(n)
/** 1 234,50 */
export const fmtCents = (n: number) => euroCents.format(n)
/** 1 235 (arrondi à l'euro supérieur, pour les grands montants affichés en gros) */
export const fmtCeil = (n: number) => euroRound.format(Math.ceil(n))
/** 1,2 k */
export const fmtCompact = (n: number) => (Math.abs(n) >= 1000 ? `${euro.format(Math.round(n / 100) / 10)} k` : euro.format(Math.round(n)))

/** Signe typographique (− et non -) pour les montants négatifs. */
export const fmtSigned = (n: number) => `${n < 0 ? '−' : ''}${fmtAmount(Math.abs(n))}`

export const round2 = (n: number) => Math.round(n * 100) / 100

/** « 3 ans 2 mois », « 5 mois », « 0 mois » */
export function fmtDuration(months: number): string {
  const years = Math.floor(months / 12)
  const rest = months % 12
  const parts: string[] = []
  if (years > 0) parts.push(`${years} an${years > 1 ? 's' : ''}`)
  if (rest > 0 || years === 0) parts.push(`${rest} mois`)
  return parts.join(' ')
}
