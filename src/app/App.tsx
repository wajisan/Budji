import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { ConfirmProvider } from '../shared/ui/ConfirmDialog'
import { EntityGate } from './EntityGate'
import { HomeLayout } from './HomeLayout'
import { Layout } from './Layout'

// Un fichier JS par module : seul le module ouvert est téléchargé.
const EntityPicker = lazy(() => import('../modules/budget').then((m) => ({ default: m.EntityPicker })))
const ApercuScreen = lazy(() => import('../modules/budget').then((m) => ({ default: m.ApercuScreen })))
const PrelevementsScreen = lazy(() => import('../modules/budget').then((m) => ({ default: m.PrelevementsScreen })))
const FreelanceScreen = lazy(() => import('../modules/budget').then((m) => ({ default: m.FreelanceScreen })))
const LoansPage = lazy(() => import('./LoanPages').then((m) => ({ default: m.LoansPage })))
const LoanNewPage = lazy(() => import('./LoanNewPage').then((m) => ({ default: m.LoanNewPage })))
const LoanDetailPage = lazy(() => import('./LoanPages').then((m) => ({ default: m.LoanDetailPage })))

export function App() {
  return (
    <BrowserRouter>
      <ConfirmProvider>
        <Suspense fallback={null}>
          <Routes>
            {/* Accueil : on choisit son entité (dossier racine), comme un profil. */}
            <Route element={<HomeLayout />}>
              <Route path="/" element={<EntityPicker />} />
            </Route>
            <Route path="/e/:entity" element={<EntityGate />}>
              <Route element={<Layout />}>
                {/* Aperçu du mois d'un dossier : `?dossier=`, la racine par défaut. */}
                <Route index element={<ApercuScreen />} />
                <Route path="prelevements" element={<PrelevementsScreen />} />
                <Route path="cra" element={<FreelanceScreen />} />
                {/* Crédits : propres à chaque entité. */}
                <Route path="credits" element={<LoansPage />} />
              </Route>
              {/* Écrans secondaires : sans onglets sur mobile. */}
              <Route element={<Layout bare />}>
                <Route path="credits/nouveau" element={<LoanNewPage />} />
                <Route path="credits/:id" element={<LoanDetailPage />} />
              </Route>
              {/* Ancien écran Budgets : l'aperçu le remplace. */}
              <Route path="*" element={<Navigate to=".." replace />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </ConfirmProvider>
    </BrowserRouter>
  )
}
