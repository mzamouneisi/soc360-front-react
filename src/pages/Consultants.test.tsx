import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Consultants } from './Consultants'
import { DialogHost } from '../components/dialog'
import type { ConsultantDto, UserDto } from '../api/types'

const { findAllMock, updateMock, deleteMock, dependenciesMock, deleteDependencyMock, deleteAllDependenciesMock, userMock } = vi.hoisted(() => ({
  findAllMock: vi.fn(),
  updateMock: vi.fn(),
  deleteMock: vi.fn(),
  dependenciesMock: vi.fn(),
  deleteDependencyMock: vi.fn(),
  deleteAllDependenciesMock: vi.fn(),
  userMock: { value: null as unknown as UserDto },
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    user: userMock.value,
    initializing: false,
    login: vi.fn(),
    logout: vi.fn(),
    setUser: vi.fn(),
    refreshMe: vi.fn(),
  }),
}))

vi.mock('../soc/SocContext', () => ({
  useSoc: () => ({
    socs: [],
    selectedSocId: 5,
    selectedSoc: null,
    favoriteSocId: null,
    favoriteSoc: null,
    loading: false,
    refreshSocs: vi.fn(),
    selectSoc: vi.fn(),
    setFavoriteSoc: vi.fn(),
    addSoc: vi.fn(),
    canAddSoc: false,
  }),
}))

vi.mock('../api/consultants', () => ({
  consultantsApi: {
    findAll: findAllMock,
    managers: vi.fn().mockResolvedValue([]),
    update: updateMock,
    create: vi.fn(),
    delete: deleteMock,
    dependencies: dependenciesMock,
    deleteDependency: deleteDependencyMock,
    deleteAllDependencies: deleteAllDependenciesMock,
    history: vi.fn().mockResolvedValue([]),
    importCsv: vi.fn(),
  },
}))

vi.mock('../api/socs', () => ({
  socsApi: { findAll: vi.fn().mockResolvedValue([]) },
}))

const responsibleUser = {
  id: 1,
  username: 'resp',
  email: 'resp@soc.fr',
  firstName: 'R',
  lastName: 'Responsable',
  phone: null,
  role: 'RESPONSIBLE_SOC',
  active: true,
  socId: 5,
  socName: 'SOC Test',
  consultantId: null,
  mustChangePassword: false,
  lastLoginAt: null,
  pageSize: 5,
} as UserDto

const managerUser = { ...responsibleUser, id: 2, role: 'MANAGER' } as UserDto
const adminUser = { ...responsibleUser, id: 9, username: 'admin', role: 'ADMIN', socId: null } as UserDto

function consultant(overrides: Partial<ConsultantDto> = {}): ConsultantDto {
  return {
    id: 10,
    username: 'jdoe',
    email: 'jdoe@soc.fr',
    firstName: 'Jean',
    lastName: 'Dupont',
    phone: null,
    role: 'CONSULTANT',
    active: true,
    socId: 5,
    socName: 'SOC Test',
    managerId: 2,
    managerName: 'Manager Test',
    position: 'Dev',
    hireDate: '2020-01-01',
    birthDate: null,
    socialNumber: null,
    salary: null,
    currency: 'EUR',
    nationality: null,
    emergencyContact: null,
    mustChangePassword: false,
    lastLoginAt: null,
    address: null,
    statutProfessionnel: null,
    positionProfessionnelle: null,
    coefficient: null,
    matricule: null,
    modePaiement: null,
    employee: true,
    hasPhoto: false,
    rttEligible: true,
    rttEligibleDate: '2020-01-01',
    note: null,
    urlLinkedin: null,
    ...overrides,
  }
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/collaborateurs']}>
      <Consultants />
      <DialogHost />
    </MemoryRouter>,
  )
}

async function openEdit(email: string) {
  findAllMock.mockResolvedValue({
    items: [consultant({ email })],
    total: 1,
    page: 0,
    size: 5,
    totalPages: 1,
  })
  renderPage()
  await screen.findByText('Jean Dupont')
  fireEvent.click(screen.getByRole('button', { name: 'Modifier' }))
  return document.querySelector('input[type="email"]') as HTMLInputElement
}

afterEach(() => {
  vi.clearAllMocks()
  userMock.value = null as unknown as UserDto
})

describe.each([
  ['RESPONSIBLE_SOC', responsibleUser],
  ['MANAGER', managerUser],
])('Consultants — email obligatoire et valide (%s)', (_role, user) => {
  it('affiche une erreur et garde la popup ouverte si l’email est vide', async () => {
    userMock.value = user
    const emailInput = await openEdit('jdoe@soc.fr')

    fireEvent.change(emailInput, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(await screen.findByText('L’email est obligatoire.')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(updateMock).not.toHaveBeenCalled()
  })

  it('affiche une erreur et ne sauvegarde pas un email sans @', async () => {
    userMock.value = user
    const emailInput = await openEdit('jdoe@soc.fr')

    fireEvent.change(emailInput, { target: { value: 'invalide' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    expect(await screen.findByText('Saisissez un email valide.')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(updateMock).not.toHaveBeenCalled()
  })
})

describe('Consultants — supprimer un utilisateur', () => {
  it('liste les objets liés, puis permet de supprimer l’utilisateur une fois la liste vide', async () => {
    userMock.value = adminUser
    findAllMock.mockResolvedValue({
      items: [consultant()],
      total: 1,
      page: 0,
      size: 5,
      totalPages: 1,
    })
    dependenciesMock.mockResolvedValue([
      { type: 'timesheet', id: 7, label: 'CRA 11/2026' },
    ])
    deleteDependencyMock.mockResolvedValue(undefined)
    deleteMock.mockResolvedValue(undefined)

    renderPage()
    await screen.findByText('Jean Dupont')
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }))

    const dependencyModal = await screen.findByRole('dialog')
    expect(await within(dependencyModal).findByText('CRA 11/2026')).toBeInTheDocument()
    expect(within(dependencyModal).getByText('CRA')).toBeInTheDocument()
    expect(within(dependencyModal).getByRole('button', { name: 'Supprimer l’utilisateur' })).toBeDisabled()

    dependenciesMock.mockResolvedValue([])
    fireEvent.click(document.getElementById('Consultants.dependances.timesheet.7.delete')!)
    await waitFor(() => expect(document.getElementById('dialog-confirm')).toBeTruthy())
    fireEvent.click(document.getElementById('dialog-confirm')!)

    await waitFor(() =>
      expect(deleteDependencyMock).toHaveBeenCalledWith(10, 'timesheet', 7),
    )
    await waitFor(() =>
      expect(document.getElementById('Consultants.dependances.empty')).toBeInTheDocument(),
    )
    const userDeleteButton = document.getElementById(
      'Consultants.dependances.supprimer.utilisateur',
    ) as HTMLButtonElement
    expect(userDeleteButton.disabled).toBe(false)

    fireEvent.click(userDeleteButton)
    await waitFor(() => expect(document.getElementById('dialog-confirm')).toBeTruthy())
    fireEvent.click(document.getElementById('dialog-confirm')!)

    await waitFor(() => expect(deleteMock).toHaveBeenCalledWith(10))
  })

  it('supprime tous les objets liés après confirmation', async () => {
    userMock.value = adminUser
    findAllMock.mockResolvedValue({
      items: [consultant()],
      total: 1,
      page: 0,
      size: 5,
      totalPages: 1,
    })
    dependenciesMock.mockResolvedValue([
      { type: 'timesheet', id: 7, label: 'CRA 11/2026' },
      { type: 'unavailability', id: 8, label: 'Indisponibilité du 2026-11-02' },
    ])
    deleteAllDependenciesMock.mockResolvedValue(undefined)

    renderPage()
    await screen.findByText('Jean Dupont')
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }))

    expect(await screen.findByText('CRA 11/2026')).toBeInTheDocument()
    dependenciesMock.mockResolvedValue([])
    fireEvent.click(document.getElementById('Consultants.dependances.tout.supprimer')!)
    await waitFor(() => expect(document.getElementById('dialog-confirm')).toBeTruthy())
    fireEvent.click(document.getElementById('dialog-confirm')!)

    await waitFor(() => expect(deleteAllDependenciesMock).toHaveBeenCalledWith(10))
    await waitFor(() =>
      expect(document.getElementById('Consultants.dependances.empty')).toBeInTheDocument(),
    )
  })

  it('propose le bouton Supprimer dans le formulaire d’édition', async () => {
    userMock.value = adminUser
    findAllMock.mockResolvedValue({
      items: [consultant()],
      total: 1,
      page: 0,
      size: 5,
      totalPages: 1,
    })
    dependenciesMock.mockResolvedValue([
      { type: 'timesheet', id: 7, label: 'CRA 11/2026' },
    ])

    renderPage()
    await screen.findByText('Jean Dupont')
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }))

    const deleteButton = document.getElementById('Consultants.form.supprimer')
    expect(deleteButton).toBeInTheDocument()
    fireEvent.click(deleteButton!)

    expect(await screen.findByText('CRA 11/2026')).toBeInTheDocument()
  })

  it('demande confirmation quand aucun objet n’est lié', async () => {
    userMock.value = adminUser
    findAllMock.mockResolvedValue({
      items: [consultant()],
      total: 1,
      page: 0,
      size: 5,
      totalPages: 1,
    })
    dependenciesMock.mockResolvedValue([])
    deleteMock.mockResolvedValue(undefined)

    renderPage()
    await screen.findByText('Jean Dupont')
    fireEvent.click(screen.getByRole('button', { name: 'Supprimer' }))

    const userDeleteButton = await waitFor(() => {
      const button = document.getElementById('Consultants.dependances.supprimer.utilisateur') as HTMLButtonElement | null
      expect(button).not.toBeNull()
      expect(button!.disabled).toBe(false)
      return button!
    })
    fireEvent.click(userDeleteButton)
    await waitFor(() => expect(document.getElementById('dialog-confirm')).toBeTruthy())
    fireEvent.click(document.getElementById('dialog-confirm')!)

    await waitFor(() => expect(deleteMock).toHaveBeenCalledWith(10))
  })
})

describe('Consultants — éligibilité RTT', () => {
  it('affiche et enregistre les champs RTT de la fiche collaborateur', async () => {
    userMock.value = responsibleUser
    findAllMock.mockResolvedValue({
      items: [consultant({ rttEligible: true, rttEligibleDate: '2020-01-01' })],
      total: 1,
      page: 0,
      size: 5,
      totalPages: 1,
    })
    renderPage()
    await screen.findByText('Jean Dupont')
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }))

    const checkbox = document.getElementById('Consultants.rtt.eligible.input') as HTMLInputElement
    const dateInput = document.getElementById('Consultants.rtt.date.input') as HTMLInputElement
    expect(checkbox.checked).toBe(true)
    expect(dateInput.value).toBe('01/01/2020')

    fireEvent.click(checkbox)
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    await waitFor(() => expect(updateMock).toHaveBeenCalled())
    const payload = updateMock.mock.calls[0][1] as { rttEligible: boolean; rttEligibleDate: string }
    expect(payload.rttEligible).toBe(false)
    expect(payload.rttEligibleDate).toBe('2020-01-01')
  })

  it('aligne la date d’éligibilité RTT sur la nouvelle date d’embauche', async () => {
    userMock.value = responsibleUser
    findAllMock.mockResolvedValue({
      items: [consultant({ hireDate: '2020-01-01', rttEligibleDate: '2020-01-01' })],
      total: 1,
      page: 0,
      size: 5,
      totalPages: 1,
    })
    renderPage()
    await screen.findByText('Jean Dupont')
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }))

    const hireInput = document.getElementById('Consultants.date.d.embauche.input') as HTMLInputElement
    const rttInput = document.getElementById('Consultants.rtt.date.input') as HTMLInputElement

    fireEvent.change(hireInput, { target: { value: '01/01/2024' } })
    fireEvent.keyDown(hireInput, { key: 'Enter', code: 'Enter' })

    await waitFor(() => expect(rttInput.value).toBe('01/01/2024'))
  })
})

describe('Consultants — note, LinkedIn et défilement du formulaire', () => {
  it('affiche et enregistre la note et l’URL LinkedIn avec un formulaire défilant', async () => {
    userMock.value = responsibleUser
    findAllMock.mockResolvedValue({
      items: [consultant({
        note: 'Note existante',
        urlLinkedin: 'https://www.linkedin.com/in/jdoe',
      })],
      total: 1,
      page: 0,
      size: 5,
      totalPages: 1,
    })
    updateMock.mockResolvedValue(consultant())
    renderPage()
    await screen.findByText('Jean Dupont')
    fireEvent.click(screen.getByRole('button', { name: 'Modifier' }))

    const scroll = document.getElementById('Consultants.form.scroll')
    expect(scroll).not.toBeNull()
    expect(scroll).toHaveClass('overflow-y-auto')
    expect((document.getElementById('Consultants.note.input') as HTMLTextAreaElement).value).toBe('Note existante')
    expect((document.getElementById('Consultants.url.linkedin.input') as HTMLInputElement).value)
      .toBe('https://www.linkedin.com/in/jdoe')

    fireEvent.change(document.getElementById('Consultants.note.input') as HTMLTextAreaElement, {
      target: { value: 'Nouvelle note' },
    })
    fireEvent.change(document.getElementById('Consultants.url.linkedin.input') as HTMLInputElement, {
      target: { value: 'https://www.linkedin.com/in/jdupont' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enregistrer' }))

    await waitFor(() => expect(updateMock).toHaveBeenCalled())
    const payload = updateMock.mock.calls[0][1] as { note: string; urlLinkedin: string }
    expect(payload.note).toBe('Nouvelle note')
    expect(payload.urlLinkedin).toBe('https://www.linkedin.com/in/jdupont')
  })
})

describe('Consultants — colonnes de la liste', () => {
  it('affiche la colonne URL LinkedIn sans les colonnes salaire et date d’embauche', async () => {
    userMock.value = responsibleUser
    findAllMock.mockResolvedValue({
      items: [consultant({ urlLinkedin: 'https://www.linkedin.com/in/jdoe', salary: 50000, hireDate: '2020-01-01' })],
      total: 1,
      page: 0,
      size: 5,
      totalPages: 1,
    })
    renderPage()
    await screen.findByText('Jean Dupont')

    const link = document.getElementById('Consultants.row.10.urlLinkedin') as HTMLAnchorElement
    expect(link).not.toBeNull()
    expect(link.getAttribute('href')).toBe('https://www.linkedin.com/in/jdoe')
    expect(link).toHaveClass('truncate', 'max-w-[180px]')
    expect(document.getElementById('Consultants.url.linkedin')).not.toBeNull()
    expect(document.getElementById('Consultants.row.10.salary')).toBeNull()
    expect(document.getElementById('Consultants.row.10.hireDate')).toBeNull()
    const mailButton = document.getElementById('Consultants.envoyer.mail.10')
    expect(mailButton).not.toBeNull()
    expect(mailButton).toHaveAttribute('title', 'Envoyer mail')
    expect((mailButton as HTMLButtonElement).disabled).toBe(false)
  })
})
