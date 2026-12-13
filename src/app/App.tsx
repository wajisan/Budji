import { lazy } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { ConfirmProvider } from '../shared/ui/ConfirmDialog'
import { Layout, PlainLayout } from './Layout'

// Un fichier JS par module : seul le module ouvert est téléchargé.
const BudgetScreen = lazy(() => import('../modules/budget').then((m) => ({ default: m.BudgetScreen })))
const CraScreen = lazy(() => import('../modules/cra').then((m) => ({ default: m.CraScreen })))
const LoansScreen = lazy(() => import('../modules/loans').then((m) => ({ default: m.LoansScreen })))
const LoanNewScreen = lazy(() => import('../modules/loans').then((m) => ({ default: m.LoanNewScreen })))
const LoanDetailScreen = lazy(() => import('../modules/loans').then((m) => ({ default: m.LoanDetailScreen })))

export function App() {
  return (
    <BrowserRouter>
      <ConfirmProvider>
        <Routes>
          <Route element={<Layout />}>
            <Route path="/budget" element={<BudgetScreen />} />
            <Route path="/cra" element={<CraScreen />} />
            <Route path="/credits" element={<LoansScreen />} />
          </Route>
          {/* Écrans secondaires : plein écran, sans barre de navigation. */}
          <Route element={<PlainLayout />}>
            <Route path="/credits/nouveau" element={<LoanNewScreen />} />
            <Route path="/credits/:id" element={<LoanDetailScreen />} />
          </Route>
          <Route path="*" element={<Navigate to="/budget" replace />} />
        </Routes>
      </ConfirmProvider>
    </BrowserRouter>
  )
}
