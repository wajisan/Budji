import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { ConfirmProvider } from '../shared/ui/ConfirmDialog'
import { Layout } from './Layout'

// Un fichier JS par module : seul le module ouvert est téléchargé.
const BudgetScreen = lazy(() => import('../modules/budget').then((m) => ({ default: m.BudgetScreen })))
const ApercuScreen = lazy(() => import('../modules/budget').then((m) => ({ default: m.ApercuScreen })))
const PrelevementsScreen = lazy(() => import('../modules/budget').then((m) => ({ default: m.PrelevementsScreen })))
const FreelanceScreen = lazy(() => import('../modules/budget').then((m) => ({ default: m.FreelanceScreen })))
const LoansScreen = lazy(() => import('../modules/loans').then((m) => ({ default: m.LoansScreen })))
const LoanNewPage = lazy(() => import('./LoanNewPage').then((m) => ({ default: m.LoanNewPage })))
const LoanDetailScreen = lazy(() => import('../modules/loans').then((m) => ({ default: m.LoanDetailScreen })))

export function App() {
  return (
    <BrowserRouter>
      <ConfirmProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/" element={<ApercuScreen />} />
            <Route path="/prelevements" element={<PrelevementsScreen />} />
            <Route path="/budget" element={<BudgetScreen />} />
            <Route path="/cra" element={<FreelanceScreen />} />
            <Route path="/credits" element={<LoansScreen />} />
          </Route>
          {/* Écrans secondaires : sans onglets sur mobile. */}
          <Route element={<Layout bare />}>
            <Route path="/credits/nouveau" element={<LoanNewPage />} />
            <Route path="/credits/:id" element={<LoanDetailScreen />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </ConfirmProvider>
    </BrowserRouter>
  )
}
