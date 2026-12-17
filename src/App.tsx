import { createBrowserRouter, Navigate, RouterProvider } from 'react-router-dom'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { AdminRoute } from './auth/AdminRoute'
import { AdminAccountRoute } from './auth/AdminAccountRoute'
import { PublicOnlyRoute } from './auth/PublicOnlyRoute'
import { PasswordGuard } from './auth/PasswordGuard'
import { NotConsultantRoute } from './auth/NotConsultantRoute'
import { ResponsibleSocRoute } from './auth/ResponsibleSocRoute'
import { FinanceRoute } from './auth/FinanceRoute'
import { MainLayout } from './layout/MainLayout'
import { Dashboard } from './pages/Dashboard'
import { Login } from './pages/Login'
import { Register } from './pages/Register'
import { VerifyEmail } from './pages/VerifyEmail'
import { ForgotPassword } from './pages/ForgotPassword'
import { ResetPassword } from './pages/ResetPassword'
import { ChangePassword } from './pages/ChangePassword'
import { Clients } from './pages/Clients'
import { Prospects } from './pages/Prospects'
import { Suppliers } from './pages/Suppliers'
import { Projects } from './pages/Projects'
import { Missions } from './pages/Missions'
import { Consultants } from './pages/Consultants'
import { Activities } from './pages/Activities'
import { MyActivities } from './pages/MyActivities'
import { ActivityTypes } from './pages/ActivityTypes'
import { CraList } from './pages/CraList'
import { CraDetailRoute } from './pages/CraDetail'
import { IndispoList } from './pages/IndispoList'
import { Unavailability } from './pages/Unavailability'
import { UnavailabilityTypes } from './pages/UnavailabilityTypes'
import { NoteFraisList } from './pages/NoteFraisList'
import { Holidays } from './pages/Holidays'
import { Facturation } from './pages/Facturation'
import { Billing } from './pages/Billing'
import { PublicInvoice } from './pages/PublicInvoice'
import { PublicQuote } from './pages/PublicQuote'
import { PaymentSettings } from './pages/PaymentSettings'
import { LeaveBalances } from './pages/LeaveBalances'
import { LeaveSettings } from './pages/LeaveSettings'
import { NotificationSettings } from './pages/NotificationSettings'
import { FichePaie } from './pages/FichePaie'
import { Documents } from './pages/Documents'
import { Messages } from './pages/Messages'
import { Support } from './pages/Support'
import { Profile } from './pages/Profile'
import { Settings } from './pages/Settings'
import { SocAdmin } from './pages/SocAdmin'
import { DemoSoc } from './pages/DemoSoc'
import { Tables } from './pages/Tables'
import { Logs } from './pages/Logs'
import { Languages } from './pages/Languages'
import { NotFound } from './pages/NotFound'

const router = createBrowserRouter(
  [
    { path: '/facture-publique/:token', element: <PublicInvoice /> },
    { path: '/devis-public/:token', element: <PublicQuote /> },
    {
      element: <PublicOnlyRoute />,
      children: [
        { path: '/login', element: <Login /> },
        { path: '/inscription', element: <Register /> },
        { path: '/auth/verify-email', element: <VerifyEmail /> },
        { path: '/auth/reset-password', element: <ResetPassword /> },
        { path: '/forgot-password', element: <ForgotPassword /> },
        { path: '/reset-password', element: <ResetPassword /> },
      ],
    },
    {
      element: <ProtectedRoute />,
      children: [
        {
          element: (
            <PasswordGuard>
              <MainLayout />
            </PasswordGuard>
          ),
          children: [
            { path: '/', element: <Dashboard /> },
            {
              path: '/prospects',
              element: (
                <NotConsultantRoute>
                  <Prospects />
                </NotConsultantRoute>
              ),
            },
            {
              path: '/clients',
              element: (
                <NotConsultantRoute>
                  <Clients />
                </NotConsultantRoute>
              ),
            },
            {
              path: '/fournisseurs',
              element: (
                <NotConsultantRoute>
                  <Suppliers />
                </NotConsultantRoute>
              ),
            },
            {
              path: '/projets',
              element: (
                <NotConsultantRoute>
                  <Projects />
                </NotConsultantRoute>
              ),
            },
            {
              path: '/missions',
              element: (
                <NotConsultantRoute>
                  <Missions />
                </NotConsultantRoute>
              ),
            },
            {
              path: '/collaborateurs',
              element: (
                <NotConsultantRoute>
                  <Consultants />
                </NotConsultantRoute>
              ),
            },
            { path: '/consultants', element: <Navigate to="/collaborateurs" replace /> },
            {
              path: '/activites',
              element: (
                <NotConsultantRoute>
                  <Activities />
                </NotConsultantRoute>
              ),
            },
            {
              path: '/types-activites',
              element: (
                <NotConsultantRoute>
                  <ActivityTypes />
                </NotConsultantRoute>
              ),
            },
            { path: '/mes-activites', element: <MyActivities /> },
            { path: '/cras', element: <CraList /> },
            { path: '/cras/:id', element: <CraDetailRoute /> },
            { path: '/indispos', element: <IndispoList /> },
            { path: '/indispos/:id', element: <CraDetailRoute /> },
            { path: '/indisponibilites', element: <Unavailability /> },
            {
              path: '/types-indisponibilites',
              element: (
                <NotConsultantRoute>
                  <UnavailabilityTypes />
                </NotConsultantRoute>
              ),
            },
            { path: '/notes-frais', element: <NoteFraisList /> },
            { path: '/soldes-conges', element: <LeaveBalances /> },
            {
              path: '/parametres-conges',
              element: (
                <ResponsibleSocRoute>
                  <LeaveSettings />
                </ResponsibleSocRoute>
              ),
            },
            { path: '/jours-feries', element: <Holidays /> },
            {
              path: '/facturation',
              element: (
                <FinanceRoute>
                  <Facturation />
                </FinanceRoute>
              ),
            },
            {
              path: '/devis-factures',
              element: (
                <ResponsibleSocRoute>
                  <Billing />
                </ResponsibleSocRoute>
              ),
            },
            {
              path: '/parametres-notifications',
              element: (
                <NotConsultantRoute>
                  <NotificationSettings />
                </NotConsultantRoute>
              ),
            },
            { path: '/fiches-paie', element: <FichePaie /> },
            { path: '/documents', element: <Documents /> },
            { path: '/messages', element: <Messages /> },
            { path: '/support', element: <Support /> },
            { path: '/profil', element: <Profile /> },
            { path: '/parametres', element: <Settings /> },
            { path: '/change-password', element: <ChangePassword /> },
            { path: '/soc', element: <SocAdmin scope="mine" /> },
            { path: '/soc/toutes', element: <SocAdmin scope="all" /> },
            {
              path: '/soc/demo',
              element: (
                <AdminRoute>
                  <DemoSoc />
                </AdminRoute>
              ),
            },
            {
              path: '/parametres-paiement',
              element: (
                <AdminAccountRoute>
                  <PaymentSettings />
                </AdminAccountRoute>
              ),
            },
            {
              path: '/tables',
              element: (
                <AdminRoute>
                  <Tables />
                </AdminRoute>
              ),
            },
            {
              path: '/langues',
              element: (
                <AdminRoute>
                  <Languages />
                </AdminRoute>
              ),
            },
            {
              path: '/logs',
              element: (
                <AdminRoute>
                  <Logs />
                </AdminRoute>
              ),
            },
          ],
        },
      ],
    },
    { path: '*', element: <NotFound /> },
  ],
  { basename: import.meta.env.BASE_URL },
)

export default function App() {
  return <RouterProvider router={router} />
}
