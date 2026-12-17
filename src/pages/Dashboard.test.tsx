import { afterEach, describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Dashboard } from './Dashboard'
import type { DashboardOverview, UserDto } from '../api/types'

const { overviewMock, userMock } = vi.hoisted(() => ({
  overviewMock: vi.fn(),
  userMock: { value: null as unknown as UserDto },
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: userMock.value }),
}))

vi.mock('../soc/SocContext', () => ({
  useSoc: () => ({
    selectedSoc: { id: 5, name: 'SOC Test' },
    selectedSocId: 5,
  }),
}))

vi.mock('../api/dashboard', () => ({
  dashboardApi: { overview: overviewMock },
}))

const baseUser = {
  id: 2,
  username: 'consultant',
  email: 'consultant@soc.fr',
  firstName: 'Jean',
  lastName: 'Dupont',
  phone: null,
  role: 'CONSULTANT',
  active: true,
  socId: 5,
  socName: 'SOC Test',
  consultantId: 2,
  mustChangePassword: false,
  lastLoginAt: null,
} as UserDto

const overview = {
  user: 'Jean Dupont',
  role: 'CONSULTANT',
  socId: 5,
  unreadMessages: 0,
  unreadNotifications: 0,
} as DashboardOverview

afterEach(() => {
  vi.clearAllMocks()
  userMock.value = null as unknown as UserDto
})

describe('Dashboard', () => {
  it('affiche le ratio collaborateurs manager / total avec une explication au survol', async () => {
    userMock.value = { ...baseUser, role: 'MANAGER' } as UserDto
    overviewMock.mockResolvedValue({
      ...overview,
      role: 'MANAGER',
      consultants: 2,
      totalConsultants: 5,
      activeCollaborators: 2,
      newCollaboratorsThisMonth: 1,
      craToRemind: 3,
      absentToday: 1,
    })

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    )

    await screen.findByText('2 / 5')
    expect(document.getElementById('Dashboard.collaborateurs.2.value')).toHaveTextContent('2 / 5')
    expect(document.getElementById('Dashboard.collaborateurs.2.link')).toHaveAttribute(
      'title',
      'Dashboard.collaborateurs.title',
    )
    expect(document.getElementById('Dashboard.activeCollaborators.value')).toHaveTextContent('2 / 2')
    expect(document.getElementById('Dashboard.newCollaboratorsThisMonth.value')).toHaveTextContent('1')
    expect(document.getElementById('Dashboard.craToRemind.value')).toHaveTextContent('3')
    expect(document.getElementById('Dashboard.absentToday.value')).toHaveTextContent('1')
  })

  it('affiche la card Devis & Factures avec les infos importantes pour le responsable SOC', async () => {
    userMock.value = { ...baseUser, role: 'RESPONSIBLE_SOC' } as UserDto
    overviewMock.mockResolvedValue({
      ...overview,
      role: 'RESPONSIBLE_SOC',
      billingQuoteCount: 4,
      billingPendingQuoteCount: 2,
      billingInvoiceCount: 6,
      billingUnpaidAmount: 1250.5,
      billingOverdueInvoiceCount: 1,
    })

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('link', { name: /Créer et suivre les devis, factures et paiements/ }))
      .toHaveAttribute('href', '/devis-factures')
    expect(document.getElementById('Dashboard.devisFactures.pendingQuotes.value')).toHaveTextContent('2 / 4')
    expect(document.getElementById('Dashboard.devisFactures.invoices.value')).toHaveTextContent('6')
    expect(document.getElementById('Dashboard.devisFactures.unpaidInvoices.value')).toHaveTextContent(/250,50/)
    expect(document.getElementById('Dashboard.devisFactures.overdueInvoices.value')).toHaveTextContent('1')
  })

  it('affiche les raccourcis consultant Mes Activités, CRA et Indisponibilités', async () => {
    userMock.value = baseUser
    overviewMock.mockResolvedValue(overview)

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('link', { name: /Consulter les activités qui me sont affectées/ }),
    ).toHaveAttribute('href', '/mes-activites')
    expect(
      screen.getByRole('link', { name: /Saisir et soumettre mes feuilles de temps/ }),
    ).toHaveAttribute('href', '/cras')
    expect(
      screen.getByRole('link', { name: /Déclarer mes indisponibilités/ }),
    ).toHaveAttribute('href', '/indisponibilites')
    expect(screen.queryByRole('link', { name: /Gérer le portefeuille clients/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /Suivre les missions en cours/ })).not.toBeInTheDocument()
  })

  it('regroupe les notes de frais dans une seule card avec les montants et les infos de communication', async () => {
    userMock.value = { ...baseUser, role: 'MANAGER' } as UserDto
    overviewMock.mockResolvedValue({
      ...overview,
      role: 'MANAGER',
      consultants: 2,
      totalConsultants: 5,
      pendingNoteFrais: 3,
      pendingNoteFraisAmount: 450.5,
      noteFraisYearTotal: 7,
      unreadMessages: 4,
      unreadNotifications: 2,
    })

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    )

    await screen.findByText('2 / 5')
    expect(screen.getAllByRole('link', { name: /Notes de frais/ })).toHaveLength(1)
    expect(document.getElementById('Dashboard.pendingNoteFrais.value')).toHaveTextContent('3')
    expect(document.getElementById('Dashboard.pendingNoteFraisAmount.value')).toHaveTextContent('450,50')
    expect(document.getElementById('Dashboard.noteFraisYearTotal.value')).toHaveTextContent('7')
    expect(document.getElementById('Dashboard.messages.non.lus.value')).toHaveTextContent('4')
    expect(document.getElementById('Dashboard.notifications.non.lues.value')).toHaveTextContent('2')
  })

  it('affiche les indicateurs admin et les raccourcis sans espace vide', async () => {
    userMock.value = { ...baseUser, role: 'ADMIN' } as UserDto
    overviewMock.mockResolvedValue({
      ...overview,
      role: 'ADMIN',
      totalUsers: 10,
      totalSocs: 3,
      totalConsultants: 8,
      activeSubscriptions: 2,
      unreadMessages: 5,
      unreadNotifications: 1,
    })

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    )

    await screen.findByText('10')
    expect(document.getElementById('Dashboard.messages.non.lus.value')).toHaveTextContent('5')
    expect(document.getElementById('Dashboard.notifications.non.lues.value')).toHaveTextContent('1')
    expect(await screen.findByRole('link', { name: /Gérer les sociétés et abonnements/ }))
      .toHaveAttribute('href', '/soc/toutes')
  })

  it('affiche le nombre de notes de frais du mois du consultant dans sa card unique', async () => {
    userMock.value = baseUser
    overviewMock.mockResolvedValue({
      ...overview,
      noteFraisStatus: 'SUBMITTED',
      noteFraisTotal: 120,
      noteFraisCount: 2,
      unreadMessages: 1,
      unreadNotifications: 3,
    })

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    )

    await screen.findByText(/120,00/)
    expect(document.getElementById('Dashboard.nombre.de.notes')).toHaveTextContent('2 note(s) ce mois')
    expect(screen.getAllByRole('link', { name: /Gérer mes notes de frais/ })).toHaveLength(1)
    expect(document.getElementById('Dashboard.messages.non.lus.value')).toHaveTextContent('1')
    expect(document.getElementById('Dashboard.notifications.non.lues.value')).toHaveTextContent('3')
  })

  it('ajoute les infos utiles sur Clients, Missions et Projets sans second raccourci Collaborateurs', async () => {
    userMock.value = { ...baseUser, role: 'RESPONSIBLE_SOC' } as UserDto
    overviewMock.mockResolvedValue({
      ...overview,
      role: 'RESPONSIBLE_SOC',
      clientCount: 8,
      activeClients: 6,
      newClientsThisMonth: 2,
      clientsWithActiveMission: 4,
      projectCount: 5,
      activeProjects: 3,
      newProjectsThisMonth: 1,
      projectsClientCount: 5,
      activeMissions: 3,
      upcomingMissions: 2,
      missionsMonthlyRevenue: 1500,
    })

    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    )

    expect(await screen.findByRole('link', { name: /Gérer le portefeuille clients/ }))
      .toHaveAttribute('href', '/clients')
    expect(document.getElementById('Dashboard.clients.actifs.total.value')).toHaveTextContent('6 / 8')
    expect(document.getElementById('Dashboard.clients.nouveaux.mois.value')).toHaveTextContent('2')
    expect(document.getElementById('Dashboard.clients.avec.mission.value')).toHaveTextContent('4')
    expect(screen.getByRole('link', { name: /Suivre les missions en cours/ }))
      .toHaveAttribute('href', '/missions')
    expect(document.getElementById('Dashboard.missions.en.cours.value')).toHaveTextContent('3')
    expect(document.getElementById('Dashboard.missions.a.venir.value')).toHaveTextContent('2')
    expect(document.getElementById('Dashboard.missions.ca.mensuel.value')).toHaveTextContent(/500,00/)
    expect(screen.getByRole('link', { name: /Gérer les projets et missions/ }))
      .toHaveAttribute('href', '/projets')
    expect(document.getElementById('Dashboard.projets.actifs.total.value')).toHaveTextContent('3 / 5')
    expect(document.getElementById('Dashboard.projets.clients.value')).toHaveTextContent('5')
    expect(document.getElementById('Dashboard.projets.nouveaux.mois.value')).toHaveTextContent('1')
    expect(document.getElementById('Dashboard.collaborateurs.3.link')).toBeNull()
  })
})
