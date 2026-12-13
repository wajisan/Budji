import { fmtAmount } from '../../../shared/lib/format'
import type { Bill } from '../model/types'

export const dailyDetail = ({ tjm, days, charges }: NonNullable<Bill['daily']>) =>
  `${fmtAmount(tjm)} € × ${days} j${charges ? ` − ${fmtAmount(charges)} %` : ''}`

export const billName = (bill: Bill) => bill.label || (bill.daily ? 'Freelance' : (bill.category ?? 'Sans libellé'))
