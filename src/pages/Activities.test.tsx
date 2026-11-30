import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Activities } from './Activities'
import type { UserDto } from '../api/types'

const {
  findAllMock,
  collaboratorsMock,
  typesFindAllMock,
  projectsFindAllMock,
  socsFindAllMock,
  userMock,
} = vi.hoisted(() => ({
  findAllMock: vi.fn(),
  collaboratorsMock: vi.fn(),
  typesFindAllMock: vi.fn(),
  projectsFindAllMock: vi.fn(),
  socsFindAllMock: vi.fn(),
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
  useSoc: () => ({ selectedSocId: 5, selectedSoc: null, socs: [], setSelectedSocId: vi.fn() }),
}))

vi.mock('../api/activities', () => ({
  activitiesApi: {
    findAll: findAllMock,
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  activityTypesApi: { findAll: typesFindAllMock },
}))

vi.mock('../api/projects', () => ({
  projectsApi: { findAll: projectsFindAllMock },
}))

vi.mock('../api/consultants', () => ({
  consultantsApi: { collaborators: collaboratorsMock },
}))

vi.mock('../api/socs', () => ({
  socsApi: { findAll: socsFindAllMock },
}))

const baseUser = {
  id: 1,
  username: 'user',
  email: 'user@soc.fr',
  firstName: 'U',
  lastName: 'User',
  phone: null,
  active: true,
  socId: 5,
  socName: 'SOC Test',
  consultantId: null,
  mustChangePassword: false,
  lastLoginAt: null,
}

beforeEach(() => {
  collaboratorsMock.mockResolvedValue([])
})

afterEach(() => {
  vi.clearAllMocks()
  userMock.value = null as unknown as UserDto
})

function activity(
  id: number,
  name: string,
  consultantId: number | null,
  typeId: number | null,
  typeLabel: string | null,
) {
  return {
    id,
    name,
    description: null,
    price: 0,
    currency: 'EUR',
    startDate: null,
    endDate: null,
    type: typeId == null ? null : { id: typeId, code: `T${typeId}`, labelFr: typeLabel, color: null },
    project: null,
    consultant:
      consultantId == null ? null : { id: consultantId, firstName: 'X', lastName: 'Y' },
    soc: { id: 5, name: 'SOC Test' },
    active: true,
    indispo: false,
    weekendAllowed: false,
    holidayAllowed: false,
  }
}

async function openCreateModal() {
  const buttons = await screen.findAllByRole('button', { name: 'Nouvelle activité' })
  fireEvent.click(buttons[0])
}

describe('Activities — ajout selon le rôle', () => {
  it('interdit les signes dans le prix et le laisse positif ou nul', async () => {
    userMock.value = { ...baseUser, role: 'MANAGER' } as UserDto
    findAllMock.mockResolvedValue([])
    collaboratorsMock.mockResolvedValue([])
    typesFindAllMock.mockResolvedValue([])
    projectsFindAllMock.mockResolvedValue([])
    socsFindAllMock.mockResolvedValue([])

    render(
      <MemoryRouter>
        <Activities />
      </MemoryRouter>,
    )

    await openCreateModal()
    const input = document.getElementById('Activities.prix.input') as HTMLInputElement
    expect(input).not.toBeNull()
    expect(input).toHaveAttribute('data-input', 'positif')

    fireEvent.change(input, { target: { value: '10' } })
    fireEvent.keyDown(input, { key: '-' })
    expect(input.value).toBe('10')
    expect(document.getElementById('Activities.prix.invalid')).toBeNull()

    fireEvent.change(input, { target: { value: '-5' } })
    expect(input.value).toBe('5')
    expect(document.getElementById('Activities.prix.invalid')).toBeNull()

    fireEvent.change(input, { target: { value: '+7' } })
    expect(input.value).toBe('7')
    expect(document.getElementById('Activities.prix.invalid')).toBeNull()
  })

  it('un manager voit ses consultants et lui-même (pas d’option Aucun)', async () => {
    userMock.value = { ...baseUser, role: 'MANAGER' } as UserDto
    findAllMock.mockResolvedValue([])
    collaboratorsMock.mockResolvedValue([
      { id: 50, fullName: 'Alice Martin', position: null, email: null, role: 'CONSULTANT' },
      { id: 60, fullName: 'Bob Durand', position: null, email: null, role: 'MANAGER' },
    ])
    typesFindAllMock.mockResolvedValue([])
    projectsFindAllMock.mockResolvedValue([])
    socsFindAllMock.mockResolvedValue([])

    render(
      <MemoryRouter>
        <Activities />
      </MemoryRouter>,
    )

    await openCreateModal()

    expect((await screen.findAllByRole('option', { name: 'Alice Martin' })).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('option', { name: 'Bob Durand' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('option', { name: 'Aucun' })).not.toBeInTheDocument()
    expect(collaboratorsMock).toHaveBeenCalledWith(5)
  })

  it('un responsable_soc voit tous les collaborateurs (manager inclus, pas d’option Aucun)', async () => {
    userMock.value = { ...baseUser, role: 'RESPONSIBLE_SOC' } as UserDto
    findAllMock.mockResolvedValue([])
    collaboratorsMock.mockResolvedValue([
      { id: 60, fullName: 'Bob Durand', position: null, email: null, role: 'MANAGER' },
      { id: 1, fullName: 'U User', position: null, email: null, role: 'RESPONSIBLE_SOC' },
    ])
    typesFindAllMock.mockResolvedValue([])
    projectsFindAllMock.mockResolvedValue([])
    socsFindAllMock.mockResolvedValue([])

    render(
      <MemoryRouter>
        <Activities />
      </MemoryRouter>,
    )

    await openCreateModal()

    expect((await screen.findAllByRole('option', { name: 'Bob Durand' })).length).toBeGreaterThan(0)
    expect(screen.getAllByRole('option', { name: 'U User' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('option', { name: 'Aucun' })).not.toBeInTheDocument()
    expect(collaboratorsMock).toHaveBeenCalledWith(5)
  })

  it('un admin peut choisir Aucun (activité partagée)', async () => {
    userMock.value = { ...baseUser, role: 'ADMIN' } as UserDto
    findAllMock.mockResolvedValue([])
    collaboratorsMock.mockResolvedValue([])
    typesFindAllMock.mockResolvedValue([])
    projectsFindAllMock.mockResolvedValue([])
    socsFindAllMock.mockResolvedValue([])

    render(
      <MemoryRouter>
        <Activities />
      </MemoryRouter>,
    )

    await openCreateModal()

    expect(screen.getByRole('option', { name: 'Aucun' })).toBeInTheDocument()
  })

  it('filtre les activités par collaborateur et par type', async () => {
    userMock.value = { ...baseUser, role: 'MANAGER' } as UserDto
    findAllMock.mockResolvedValue([
      activity(1, 'Mission A', 50, 1, 'Développement'),
      activity(2, 'Mission B', 51, 2, 'Réunion'),
    ])
    collaboratorsMock.mockResolvedValue([
      { id: 50, fullName: 'Alice Martin', position: null, email: null, role: 'CONSULTANT' },
      { id: 51, fullName: 'Bob Durand', position: null, email: null, role: 'CONSULTANT' },
    ])
    typesFindAllMock.mockResolvedValue([
      { id: 1, code: 'DEV', labelFr: 'Développement', color: null, active: true },
      { id: 2, code: 'REU', labelFr: 'Réunion', color: null, active: true },
    ])
    projectsFindAllMock.mockResolvedValue([])
    socsFindAllMock.mockResolvedValue([])

    render(
      <MemoryRouter>
        <Activities />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Mission A')).toBeInTheDocument()
    expect(screen.getByText('Mission B')).toBeInTheDocument()

    const selects = screen.getAllByRole('combobox')
    fireEvent.change(selects[0], { target: { value: '50' } })

    expect(screen.getByText('Mission A')).toBeInTheDocument()
    expect(screen.queryByText('Mission B')).not.toBeInTheDocument()

    fireEvent.change(selects[0], { target: { value: '' } })
    fireEvent.change(selects[1], { target: { value: '2' } })

    expect(screen.queryByText('Mission A')).not.toBeInTheDocument()
    expect(screen.getByText('Mission B')).toBeInTheDocument()
    expect(collaboratorsMock).toHaveBeenCalled()
  })
})
