import { tr } from '../i18n/translate'
import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import type { Role } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { ROLE_LABELS } from '../lib/format'
import { UserAvatar } from '../components/UserAvatar'
import { SocSelector } from '../soc/SocSelector'
import { NotificationBell } from './NotificationBell'
import { GlobalLoading } from '../components/GlobalLoading'
import { useI18n } from '../i18n'
import { LanguageSelector } from '../i18n/LanguageSelector'
import { dialog } from '../components/dialog'
import { SocBrandLogo } from './SocBrandLogo'
import { CompanyExportButton } from '../components/CompanyExportButton'
import { isNavItemVisible } from './navVisibility'
import { ReadOnlyGuard } from '../license/ReadOnlyGuard'

interface NavItem {
  to: string
  id: string
  label: string
  icon: string
  end?: boolean
  roles?: Role[]
  usernames?: string[]
  employeeOnly?: boolean
}

interface NavSection {
  id?: string
  title?: string
  items: NavItem[]
}

const ICONS = {
  dashboard: 'M3 13h8V3H3v10Zm0 8h8v-6H3v6Zm10 0h8V11h-8v10Zm0-18v6h8V3h-8Z',
  clients: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4Zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4Z',
  suppliers: 'M2 15h2v2h2v-2h4v2h2v-2h4v2h2v-2h2a2 2 0 0 0 2-2v-2l-1-5h-4V5h-2v3H5L3 9v6h-1v2Zm18-6h-2l.5 3H20v-3Z',
  projects: 'M10 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-8l-2-2Z',
  missions: 'M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm-5 14H7v-2h7v2Zm3-4H7v-2h10v2Zm0-4H7V7h10v2Z',
  consultants: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3Zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3Zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5Zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5Z',
  activities: 'M13 3a9 9 0 0 0-9 9H1l3.89 3.89.07.14A9 9 0 1 0 13 3Zm0 8h5a5 5 0 0 1-5 5V11Z',
  cra: 'M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm-2 12h-2V7h-2v8h-2V7h-2v8h-2V7H9v8H7v-2H5v4h14v-2Z',
  expenses: 'M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm3.5 8h-7v-2h7Zm-2 6h-3v-2h3Z',
  holiday: 'M19 3h-1V1h-2v2H8V1H6v2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm0 16H5V8h14v11ZM7 10h5v5H7v-5Z',
  billing: 'M20 8h-3V4H3a2 2 0 0 0-2 2v11h2a2 2 0 1 0 4 0h6a2 2 0 1 0 4 0h4V8l-1-4H5v2h15v10h-4V8Z',
  payslips: 'M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2Zm-7 14H7v-2h5v2Zm5-4H7v-2h10v2Zm0-4H7V7h10v2Z',
  documents: 'M6 2a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6H6Zm7 7V3.5L18.5 9H13Zm-1 10c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3Z',
  messages: 'M20 2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h14l4 4V4a2 2 0 0 0-2-2Zm-2 12H6v-2h12v2Zm0-3H6V9h12v2Zm0-3H6V6h12v2Z',
  support: 'M11 18h2v-2h-2v2Zm1-16A10 10 0 0 0 2 12a10 10 0 0 0 10 10 10 10 0 0 0 10-10A10 10 0 0 0 12 2Zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8Zm0-14a4 4 0 0 0-4 4h2a2 2 0 1 1 4 0c0 2-3 1.75-3 5h2c0-2.25 3-2.5 3-5a4 4 0 0 0-4-4Z',
  users: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4Zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4Z',
  soc: 'M11 7h2v2h-2V7Zm0 4h2v6h-2v-6Zm1-9a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 18a8 8 0 1 1 8-8 8 8 0 0 1-8 8Z',
  tables: 'M2 20h20v-4H2v4Zm2-3h2v2H4v-2Zm-2-4h20v-4H2v4Zm4-3H4v-2h2v2Zm-4-4h20V4H2v4Z',
  logs: 'M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm0 2v12h16V6H4Zm3 3 3 3-3 3 1.5 1.5L12 12 8.5 7.5 7 9Zm6 6h4v2h-4v-2Z',
  languages: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm6.93 6h-2.95a15.65 15.65 0 0 0-1.38-3.56A8.03 8.03 0 0 1 18.93 8ZM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96ZM4.26 14a7.96 7.96 0 0 1 0-4h3.38a16.5 16.5 0 0 0 0 4H4.26Zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56A8.03 8.03 0 0 1 5.08 16Zm2.95-8H5.08a8.03 8.03 0 0 1 4.33-3.56A15.65 15.65 0 0 0 8.03 8ZM12 19.96a13.6 13.6 0 0 1-1.91-3.96h3.82A13.6 13.6 0 0 1 12 19.96ZM14.34 14H9.66a14.6 14.6 0 0 1 0-4h4.68a14.6 14.6 0 0 1 0 4Zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95a8.03 8.03 0 0 1-4.33 3.56ZM16.36 14a16.5 16.5 0 0 0 0-4h3.38a7.96 7.96 0 0 1 0 4h-3.38Z',
  profile: 'M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4Zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4Z',
}

function NavSection({
  section,
  role,
  username,
  employee,
}: {
  section: NavSection
  role: Role
  username: string
  employee: boolean
}) {
  const items = section.items.filter((item) => isNavItemVisible(item, role, username, employee))
  if (items.length === 0) return null

  return (
    <div>
      {section.title && (
        <p
          id={section.id}
          className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-wider text-gray-500"
        >
          {section.title}
        </p>
      )}
      <div id={section.id ? section.id + '.items' : undefined} className="space-y-0.5">
        {items.map((item) => (
          <NavLink
            key={item.to}
            id={item.id}
            to={item.to}
            end={item.end ?? item.to === '/'}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                isActive
                  ? 'bg-brand-600 text-white'
                  : 'text-gray-300 hover:bg-gray-800 hover:text-white'
              }`
            }
          >
            <svg className="h-5 w-5 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d={item.icon} />
            </svg>
            {item.label}
          </NavLink>
        ))}
      </div>
    </div>
  )
}

function HorlogeNumerique() {
  const { locale } = useI18n()
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const date = now.toLocaleDateString(locale, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })
  const time = now.toLocaleTimeString(locale, { hour12: false })

  return (
    <div className="text-left">
      <div id="MainLayout.horloge.heure" className="font-mono text-lg font-semibold tracking-wider text-horloge">
        {time}
      </div>
      <div id="MainLayout.horloge.date" className="text-lg text-gray-400">{date}</div>
    </div>
  )
}

export function MainLayout() {
  const { user, logout } = useAuth()
  const { t } = useI18n()

  async function confirmLogout() {
    const ok = await dialog.confirm(t('app.logoutConfirm'), {
      variant: 'warning',
      danger: true,
      okLabel: t('app.logout'),
    })
    if (ok) logout()
  }

  if (!user) return null

  const isAdmin = user.role === 'ADMIN'
  const _LAST_COMMIT_ = '2026_12_23_16_48_32'

  const sections: NavSection[] = [
    {
      items: [
        { to: '/', id: 'nav.dashboard', label: t('nav.dashboard'), icon: ICONS.dashboard },
      ],
    },
    {
      id: 'nav.group.management',
      title: t('nav.group.management'),
      items: [
        { to: '/prospects', id: 'nav.prospects', label: t('nav.prospects'), icon: ICONS.clients, roles: ['ADMIN', 'RESPONSIBLE_SOC', 'MANAGER'] },
        { to: '/clients', id: 'nav.clients', label: t('nav.clients'), icon: ICONS.clients },
        { to: '/fournisseurs', id: 'nav.suppliers', label: t('nav.suppliers'), icon: ICONS.suppliers },
        { to: '/projets', id: 'nav.projects', label: t('nav.projects'), icon: ICONS.projects },
        { to: '/types-activites', id: 'nav.activityTypes', label: t('nav.activityTypes'), icon: ICONS.activities },
        { to: '/activites', id: 'nav.activities', label: t('nav.activities'), icon: ICONS.activities },
        { to: '/collaborateurs', id: 'nav.consultants', label: t('nav.consultants'), icon: ICONS.consultants },
        { to: '/missions', id: 'nav.missions', label: t('nav.missions'), icon: ICONS.missions },
      ],
    },
    {
      id: 'nav.group.activity',
      title: t('nav.group.activity'),
      items: [
        { to: '/mes-activites', id: 'nav.myActivities', label: t('nav.myActivities'), icon: ICONS.activities, roles: ['CONSULTANT'] },
        { to: '/cras', id: 'nav.cra', label: t('nav.cra'), icon: ICONS.cra },
        { to: '/indisponibilites', id: 'nav.unavailability', label: t('nav.unavailability'), icon: ICONS.holiday },
        { to: '/types-indisponibilites', id: 'nav.unavailabilityTypes', label: t('nav.unavailabilityTypes'), icon: ICONS.holiday, roles: ['ADMIN', 'RESPONSIBLE_SOC'] },
        { to: '/notes-frais', id: 'nav.expenses', label: t('nav.expenses'), icon: ICONS.expenses },
        { to: '/soldes-conges', id: 'nav.leaveBalances', label: 'Soldes de congés', icon: ICONS.holiday, employeeOnly: true },
        { to: '/jours-feries', id: 'nav.holidays', label: t('nav.holidays'), icon: ICONS.holiday },
      ],
    },
    {
      id: 'nav.group.finance',
      title: t('nav.group.finance'),
      items: [
        { to: '/facturation', id: 'nav.billing', label: t('nav.billing'), icon: ICONS.billing, roles: ['RESPONSIBLE_SOC', 'ADMIN'] },
        { to: '/devis-factures', id: 'nav.quotesInvoices', label: 'Devis & Factures', icon: ICONS.billing, roles: ['RESPONSIBLE_SOC'] },
        { to: '/fiches-paie', id: 'nav.payslips', label: t('nav.payslips'), icon: ICONS.payslips },
      ],
    },
    {
      id: 'nav.group.space',
      title: t('nav.group.space'),
      items: [
        { to: '/documents', id: 'nav.documents', label: t('nav.documents'), icon: ICONS.documents },
        { to: '/messages', id: 'nav.messages', label: t('nav.messages'), icon: ICONS.messages },
        { to: '/support', id: 'nav.support', label: t('nav.support'), icon: ICONS.support },
        { to: '/parametres', id: 'nav.settings', label: t('nav.settings'), icon: ICONS.support },
        { to: '/parametres-conges', id: 'nav.leaveSettings', label: 'Paramètres congés', icon: ICONS.support, roles: ['RESPONSIBLE_SOC'] },
        { to: '/parametres-notifications', id: 'nav.notificationSettings', label: t('nav.notificationSettings'), icon: ICONS.support, roles: ['ADMIN', 'RESPONSIBLE_SOC', 'MANAGER'] },
      ],
    },
  ]

  if (user.role === 'ADMIN' || user.role === 'RESPONSIBLE_SOC') {
    const socItems: NavItem[] = []
    if (isAdmin) {
      socItems.push({ to: '/soc/demo', id: 'nav.demoSoc', label: t('nav.demoSoc'), icon: ICONS.soc })
    }
    socItems.push({ to: '/soc', id: 'nav.mySocs', label: t('nav.mySocs'), icon: ICONS.soc, end: true })
    socItems.push({ to: '/soc/toutes', id: 'nav.allSocs', label: t('nav.allSocs'), icon: ICONS.soc })
    sections.splice(1, 0, { id: 'nav.group.socs', title: t('nav.group.socs'), items: socItems })
  }

  if (isAdmin) {
    sections.push({
      id: 'nav.group.admin',
      title: t('nav.group.admin'),
      items: [
        { to: '/parametres-paiement', id: 'nav.paymentSettings', label: t('PaymentSettings.title'), icon: ICONS.support, usernames: ['admin'] },
        { to: '/tables', id: 'nav.tables', label: t('nav.tables'), icon: ICONS.tables },
        { to: '/langues', id: 'nav.languages', label: t('nav.languages'), icon: ICONS.languages },
        { to: '/logs', id: 'nav.logs', label: t('nav.logs'), icon: ICONS.logs },
      ],
    })
  }

  return (
    <div className="flex h-full">
      <aside id="app-sidebar" className="flex w-64 shrink-0 flex-col overflow-y-auto bg-gray-900 text-gray-300">
        <div id="app-brand" className="flex h-32 shrink-0 items-center justify-center gap-2 px-3 text-lg font-bold text-white">
          <SocBrandLogo />
        </div>

        <div id="_horloge_numerique" className="px-5 pb-3">
          <HorlogeNumerique />
        </div>

        <p id="MainLayout.last.commit" className="px-5 pb-2 text-gray-500 font_last_commit">
          {tr('MainLayout.last.commit')} <br></br><span id="MainLayout.last.commit.value">{_LAST_COMMIT_}</span>
        </p>

        <nav className="flex-1 space-y-0.5 px-3 pb-4">
          {sections.map((section, i) => (
            <NavSection key={i} section={section} role={user.role} username={user.username} employee={user.employee !== false} />
          ))}
        </nav>

        <div className="border-t border-gray-800 p-3">
          <NavLink
            id="app.profile"
            to="/profil"
            className="flex items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-sm font-medium text-gray-300 transition hover:bg-gray-800 hover:text-white"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
              <path d={ICONS.profile} />
            </svg>
            {t('app.profile')}
          </NavLink>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header id="app-header" className="flex h-16 shrink-0 items-center justify-between border-b border-gray-200 bg-white px-6">
          <div className="flex items-center gap-3">
            {isAdmin ? (
              <NavLink
                id="app.header.dashboard"
                to="/"
                className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-1.5 text-sm font-medium text-white transition hover:bg-brand-700"
              >
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d={ICONS.dashboard} />
                </svg>
                {t('nav.dashboard')}
              </NavLink>
            ) : (
              <SocSelector />
            )}
            {user.role === 'RESPONSIBLE_SOC' && (
              <div id="MainLayout.export.container">
                <CompanyExportButton iconOnly />
              </div>
            )}
          </div>
          <div className="flex items-center gap-3">
            <LanguageSelector />
            <NotificationBell />
            <NavLink
              id="app.viewProfile"
              to="/profil"
              title={t('app.viewProfile')}
              className="flex items-center gap-2 rounded-full border border-gray-200 bg-white py-1 pl-1 pr-3 shadow-sm transition hover:border-brand-600 hover:shadow"
            >
              <UserAvatar
                id="app.user.avatar"
                userId={user.id}
                firstName={user.firstName}
                lastName={user.lastName}
                hasPhoto={user.hasPhoto}
              />
              <div className="leading-tight">
                <p id="app.user.name" className="text-sm font-semibold text-gray-900">
                  {user.firstName} {user.lastName}
                </p>
                <p id="app.user.role" className="text-xs text-gray-500">{ROLE_LABELS[user.role]}</p>
              </div>
            </NavLink>
            <button
              id="app.logout"
              onClick={() => void confirmLogout()}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-red-400 transition hover:bg-red-50 hover:text-red-600"
              title={t('app.logout')}
              aria-label={t('app.logout')}
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
                <path d="M17 7l-1.41 1.41L18.17 11H8v2h10.17l-2.58 2.58L17 17l5-5ZM4 5h8V3H4c-1.1 0-2 .9-2 2v14c0 1.1.9 2 2 2h8v-2H4V5Z" />
              </svg>
            </button>
          </div>
        </header>

        <main id="app-main" className="flex-1 overflow-y-auto p-6" style={{ background: 'var(--app-bg)' }}>
          {user.licenseReadOnly && (
            <div
              id="License.readonly.banner"
              role="alert"
              className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
            >
              <p id="License.readonly.title" className="font-semibold">{t('License.readonly.title')}</p>
              <p id="License.readonly.message" className="mt-1">
                {t('License.readonly.message', { date: user.licenseAccessEndDate ?? '' })}
              </p>
            </div>
          )}
          <ReadOnlyGuard />
          <Outlet />
        </main>
        <footer
          id="app-footer"
          className="shrink-0 border-t border-gray-200 bg-white px-6 py-2 text-center text-base font-bold text-black"
        >
          <span id="app.footer.copyright">
            © Copyright SOC360{' '}
            <a
              id="app.footer.website"
              href="https://www.eisi-consulting.fr"
              target="_blank"
              rel="noreferrer"
              className="text-brand-600 hover:underline"
            >
              www.eisi-consulting.fr
            </a>
          </span>
        </footer>
      </div>
      <GlobalLoading />
    </div>
  )
}
