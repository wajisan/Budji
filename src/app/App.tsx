import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { ConfirmProvider } from '../shared/ui/ConfirmDialog'
import { EntityGate } from './EntityGate'
import { HomeLayout } from './HomeLayout'
import { Layout } from './Layout'
import { currentSpace } from '../shared/storage/space'
import { AccountBadge } from './auth/AccountBadge'
import { useDesktop } from '../shared/lib/useMediaQuery'

// Un fichier JS par module : seul le module ouvert est téléchargé.
const EntityPicker = lazy(() => import('../modules/budget').then((m) => ({ default: m.EntityPicker })))
const ApercuScreen = lazy(() => import('../modules/budget').then((m) => ({ default: m.ApercuScreen })))
const PrelevementsScreen = lazy(() => import('../modules/budget').then((m) => ({ default: m.PrelevementsScreen })))
const FreelanceScreen = lazy(() => import('../modules/budget').then((m) => ({ default: m.FreelanceScreen })))
const LoansPage = lazy(() => import('./LoanPages').then((m) => ({ default: m.LoansPage })))
const LoanNewPage = lazy(() => import('./LoanNewPage').then((m) => ({ default: m.LoanNewPage })))
const LoanDetailPage = lazy(() => import('./LoanPages').then((m) => ({ default: m.LoanDetailPage })))
const WelcomeScreen = lazy(() => import('./auth/AuthScreens').then((m) => ({ default: m.WelcomeScreen })))
const LoginScreen = lazy(() => import('./auth/AuthScreens').then((m) => ({ default: m.LoginScreen })))
const SignupScreen = lazy(() => import('./auth/AuthScreens').then((m) => ({ default: m.SignupScreen })))
const AccountScreen = lazy(() => import('./auth/AccountScreen').then((m) => ({ default: m.AccountScreen })))
const AdminScreen = lazy(() => import('./auth/AdminScreen').then((m) => ({ default: m.AdminScreen })))

/** Accueil : au tout premier lancement, le choix compte ou invité ; ensuite, les entités. */
function Home() {
  const desktop = useDesktop()
  if (currentSpace() === null) return <WelcomeScreen />
  // Sur mobile, l'accès au compte est dans l'en-tête de l'accueil (en large : en bas de la barre latérale).
  return <EntityPicker actions={desktop ? undefined : <AccountBadge compact />} />
}

export function App() {
  return (
    <BrowserRouter>
      <ConfirmProvider>
        <Suspense fallback={null}>
          <Routes>
            {/* Accueil : on choisit son entité (dossier racine), comme un profil. */}
            <Route element={<HomeLayout />}>
              <Route path="/" element={<Home />} />
              <Route path="/connexion" element={<LoginScreen />} />
              <Route path="/inscription" element={<SignupScreen />} />
              <Route path="/compte" element={<AccountScreen />} />
              <Route path="/admin" element={<AdminScreen />} />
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
