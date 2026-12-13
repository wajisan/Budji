import { useDeferredValue, useMemo } from 'react'
import { buildSchedule } from './schedule'
import { currentRow, projectSavings, remainingRows, repaidShare, sumInterests, sumPayments } from './summary'
import type { Loan } from './types'

/** Tout ce que l'écran d'un crédit affiche, recalculé seulement quand ses entrées changent. */
export function useLoanReport(loan: Loan) {
  const { credit, taux, mois, firstDate, mensualiteInput } = loan
  const rows = useMemo(() => buildSchedule({ credit, taux, mois, firstDate, mensualiteInput }), [credit, taux, mois, firstDate, mensualiteInput])

  // La simulation suit la frappe en différé : la saisie reste fluide même sur 600 échéances.
  const actuelle = useDeferredValue(loan.epargnActuelle)
  const mensuelle = useDeferredValue(loan.epargneMensuelle)
  const debut = useDeferredValue(loan.epargneDateDebut)
  const projection = useMemo(
    () => projectSavings(rows, { epargnActuelle: actuelle, epargneMensuelle: mensuelle, epargneDateDebut: debut }),
    [rows, actuelle, mensuelle, debut],
  )

  return useMemo(() => {
    const current = currentRow(rows)
    const left = remainingRows(rows, current)
    const early = projection?.early ?? null
    const savedNow = current ? (projection?.savings.get(current.mois) ?? null) : null
    return {
      rows,
      current,
      projection,
      early,
      /** Épargne projetée au mois en cours, si la simulation est remplie. */
      savedNow,
      remainingMonths: left.length,
      remainingTotal: sumPayments(left),
      remainingInterests: sumInterests(left),
      totalInterests: sumInterests(rows),
      repaid: repaidShare(rows, current),
    }
  }, [rows, projection])
}

export type LoanReport = ReturnType<typeof useLoanReport>
