import { fmtAmount } from '../../../shared/lib/format'
import type { Bill } from '../model/types'

export const dailyDetail = ({ tjm, days }: NonNullable<Bill['daily']>) => `${fmtAmount(tjm)} € × ${days} j`

export const billName = (bill: Bill) => bill.label || (bill.daily ? 'Freelance' : 'Sans libellé')
