import { newId } from '../../../shared/lib/ids'
import { loansStore } from './storage'
import type { Loan, LoanConfig } from './types'

export function createLoan(name: string, config: LoanConfig, entity?: string): Loan {
  const loan: Loan = { id: newId('credit'), name: name.trim(), createdAt: new Date().toISOString(), ...config, ...(entity ? { entity } : {}) }
  loansStore.set((all) => [...all, loan])
  return loan
}

export function updateLoan(id: string, patch: Partial<Omit<Loan, 'id' | 'createdAt'>>): void {
  loansStore.set((all) => all.map((loan) => (loan.id === id ? { ...loan, ...patch } : loan)))
}

export function removeLoan(id: string): void {
  loansStore.set((all) => all.filter((loan) => loan.id !== id))
}
