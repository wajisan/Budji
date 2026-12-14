/** Module crédits (ex-Amorti) : échéancier, progression et simulation de remboursement anticipé. */
export { LoansScreen } from './components/LoansScreen'
export { LoanNewScreen } from './components/LoanNewScreen'
export { LoanDetailScreen } from './components/LoanDetailScreen'
export { loansStore, readLoans } from './model/storage'
export { buildSchedule } from './model/schedule'
export { monthPayment, paymentDay } from './model/payment'
export type { Loan, ScheduleRow } from './model/types'
