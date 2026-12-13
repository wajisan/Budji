/** Nombre saisi à la française (virgule acceptée) ; NaN si invalide. */
export function parseAmount(value: string | undefined): number {
  if (value === undefined) return NaN
  const trimmed = value.trim().replace(/\s/g, '').replace(',', '.')
  return trimmed === '' ? NaN : Number(trimmed)
}
