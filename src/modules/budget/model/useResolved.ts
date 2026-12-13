import { useMemo } from 'react'
import { craStore, monthWorkedDays, type MonthView } from '../../cra'
import { loansStore, monthPayment, paymentDay } from '../../loans'
import { resolveMonth } from './resolve'
import { notebooksStore } from './storage'

/** Carnets chiffrés pour un mois. L'édition part toujours des carnets enregistrés. */
export function useResolvedNotebooks(view: MonthView) {
  const notebooks = notebooksStore.use()
  const calendars = craStore.use()
  const loans = loansStore.use()
  return useMemo(
    () =>
      resolveMonth(notebooks, {
        month: view.month,
        daysOf: (id) => monthWorkedDays(calendars, id, view),
        loanOf: (id) => {
          const loan = loans.find((l) => l.id === id)
          return loan && { name: loan.name, payment: monthPayment(loan, view), day: paymentDay(loan) }
        },
      }),
    [notebooks, calendars, loans, view],
  )
}
