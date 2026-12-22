import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { SocAdmin } from './SocAdmin'
import type { SocDto, UserDto } from '../api/types'

const { findAllMock, updateMock, confirmMock, searchSocMock, userMock, socsMock } = vi.hoisted(() => ({
  findAllMock: vi.fn(),
  updateMock: vi.fn(),
  confirmMock: vi.fn().mockResolvedValue(false),
  searchSocMock: vi.fn(),
  userMock: { value: null as unknown as UserDto },
  socsMock: { value: [] as { id: number; name: string }[] },
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: userMock.value }),
}))

vi.mock('../soc/SocContext', () => ({
  useSoc: () => ({ socs: socsMock.value }),
}))

vi.mock('../soc/AddSocModal', () => ({
  AddSocModal: () => null,
}))

vi.mock('../api/socs', () => ({
  socsApi: {
    findAll: findAllMock,
    update: updateMock,
  },
}))

vi.mock('../api/auth', () => ({
  authApi: {
    searchSoc: searchSocMock,
  },
}))

vi.mock('../api/license', () => ({
  socExpiredAccessApi: {
    get: vi.fn().mockResolvedValue({
      id: null, socId: 1, active: false, durationDays: 30, startDate: null, endDate: null,
      revokedAt: null, licenseExpired: false, mode: 'NORMAL', licenseAccessEndDate: null,
    }),
    update: vi.fn(),
    revoke: vi.fn(),
    history: vi.fn().mockResolvedValue([]),
  },
  companyExportApi: {
    start: vi.fn(),
    list: vi.fn().mockResolvedValue([]),
    get: vi.fn(),
    retry: vi.fn(),
    download: vi.fn(),
  },
}))

vi.mock('../components/dialog', () => ({
  dialog: {
    confirm: confirmMock,
    success: vi.fn(),
    error: vi.fn(),
  },
}))

const adminUser = {
  id: 1,
  username: 'admin',
  email: 'admin@soc.fr',
  firstName: 'Ad',
  lastName: 'Min',
  phone: null,
  role: 'ADMIN',
  active: true,
  socId: null,
  socName: null,
  consultantId: null,
  mustChangePassword: false,
  lastLoginAt: null,
  pageSize: 5,
} as UserDto

const soc = (overrides: Partial<SocDto> = {}): SocDto => ({
  id: 1,
  name: 'Acme',
  description: null,
  siret: '123',
  gerant: 'Alice',
  address: { street: null, zipCode: null, city: 'Paris', country: null },
  ...overrides,
})

afterEach(() => {
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  userMock.value = null as unknown as UserDto
  socsMock.value = []
})

describe('SocAdmin', () => {
  it('ouvre le formulaire de la société dans une popup au clic sur la ligne', async () => {
    userMock.value = adminUser
    findAllMock.mockResolvedValue([soc()])

    render(
      <MemoryRouter>
        <SocAdmin />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Acme')).toBeInTheDocument()
    fireEvent.click(document.getElementById('table.row.1') as HTMLElement)

    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('Modifier Acme')).toBeInTheDocument()
  })

  it('affiche les flags du site web et de l’adresse', async () => {
    userMock.value = adminUser
    findAllMock.mockResolvedValue([soc({
      website: 'https://acme.com',
      address: { street: 'Rue de Paris', zipCode: '75001', city: 'Paris', country: 'France' },
    })])
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({
        features: [{
          properties: { city: 'Paris', postcode: '75001', street: 'Rue de Paris', name: 'Rue de Paris' },
        }],
      }),
    })))

    render(
      <MemoryRouter>
        <SocAdmin />
      </MemoryRouter>,
    )

    await screen.findByText('Acme')
    fireEvent.click(document.getElementById('table.row.1') as HTMLElement)
    await screen.findByRole('dialog')

    expect(document.getElementById('SocAdmin.adresse.card')).not.toBeNull()
    expect(document.getElementById('SocAdmin.site.web.valid')).not.toBeNull()
    expect(document.getElementById('SocAdmin.pays.valid')).not.toBeNull()
    expect(document.getElementById('SocAdmin.code.postal.valid')).not.toBeNull()
    await waitFor(() => expect(document.getElementById('SocAdmin.ville.valid')).not.toBeNull())
    expect(document.getElementById('SocAdmin.rue.valid')).not.toBeNull()

    fireEvent.change(document.getElementById('SocAdmin.site.web.input') as HTMLInputElement, {
      target: { value: 'abc' },
    })
    await waitFor(() => expect(document.getElementById('SocAdmin.site.web.invalid')).not.toBeNull())
  })

  it('demande confirmation si l’adresse de la société est invalide', async () => {
    userMock.value = adminUser
    findAllMock.mockResolvedValue([soc()])

    render(
      <MemoryRouter>
        <SocAdmin />
      </MemoryRouter>,
    )

    await screen.findByText('Acme')
    fireEvent.click(document.getElementById('table.row.1') as HTMLElement)
    await screen.findByRole('dialog')

    fireEvent.change(document.getElementById('SocAdmin.code.postal.input') as HTMLInputElement, {
      target: { value: '750' },
    })
    fireEvent.click(document.getElementById('common.save') as HTMLElement)

    await waitFor(() => expect(confirmMock).toHaveBeenCalledWith(
      "L'adresse n'est pas valide. Voulez-vous confirmer la sauvegarde ?",
      expect.objectContaining({ variant: 'warning' }),
    ))
    expect(updateMock).not.toHaveBeenCalled()
    expect(document.getElementById('SocAdmin.code.postal.warning')).not.toBeNull()
  })

  it("ne propose pas la gestion du logo à l'administrateur", async () => {
    userMock.value = adminUser
    findAllMock.mockResolvedValue([soc()])

    render(
      <MemoryRouter>
        <SocAdmin />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Acme')).toBeInTheDocument()
    fireEvent.click(document.getElementById('table.row.1') as HTMLElement)
    expect(await screen.findByRole('dialog')).toBeInTheDocument()

    expect(document.getElementById('SocLogo.fieldset')).toBeNull()
  })

  it('propose la gestion du logo au responsable de la société', async () => {
    userMock.value = { ...adminUser, role: 'RESPONSIBLE_SOC', socId: 1 }
    socsMock.value = [{ id: 1, name: 'Acme' }]
    findAllMock.mockResolvedValue([soc()])

    render(
      <MemoryRouter>
        <SocAdmin />
      </MemoryRouter>,
    )

    expect(await screen.findByText('Acme')).toBeInTheDocument()
    fireEvent.click(document.getElementById('table.row.1') as HTMLElement)
    expect(await screen.findByRole('dialog')).toBeInTheDocument()

    expect(document.getElementById('SocLogo.fieldset')).not.toBeNull()
  })

  it('affiche une icône d’avertissement si la société est inconnue et des flags sur SIRET/NAF', async () => {
    userMock.value = adminUser
    searchSocMock.mockResolvedValue([])
    findAllMock.mockResolvedValue([soc({
      siret: '12345678900011',
      codeNaf: '73.11Z',
    })])

    render(
      <MemoryRouter>
        <SocAdmin />
      </MemoryRouter>,
    )

    await screen.findByText('Acme')
    fireEvent.click(document.getElementById('table.row.1') as HTMLElement)
    await screen.findByRole('dialog')

    expect(document.getElementById('SocAdmin.code.naf.valid')).not.toBeNull()
    await waitFor(() => expect(document.getElementById('SocAdmin.siret.warning')).not.toBeNull(), {
      timeout: 2000,
    })
    expect(searchSocMock).toHaveBeenCalledWith(undefined, '12345678900011')
    expect(document.getElementById('SocAdmin.nom.de.la.societe.warning')).not.toBeNull()

    fireEvent.change(document.getElementById('SocAdmin.siret.input') as HTMLInputElement, {
      target: { value: '123' },
    })
    expect(document.getElementById('SocAdmin.siret.warning')).not.toBeNull()
    fireEvent.change(document.getElementById('SocAdmin.code.naf.input') as HTMLInputElement, {
      target: { value: 'abc' },
    })
    expect(document.getElementById('SocAdmin.code.naf.warning')).not.toBeNull()
  })

  it('filtre les caractères non numériques du code postal si le pays est la France', async () => {
    userMock.value = adminUser
    findAllMock.mockResolvedValue([soc({
      address: { street: null, zipCode: null, city: null, country: 'FRANCE' },
    })])

    render(
      <MemoryRouter>
        <SocAdmin />
      </MemoryRouter>,
    )

    await screen.findByText('Acme')
    fireEvent.click(document.getElementById('table.row.1') as HTMLElement)
    await screen.findByRole('dialog')

    const postal = document.getElementById('SocAdmin.code.postal.input') as HTMLInputElement
    fireEvent.change(postal, { target: { value: '75AB001' } })
    expect(postal.value).toBe('75001')
    fireEvent.change(postal, { target: { value: '75001 CEDEX' } })
    expect(postal.value).toBe('75001')
  })


describe('SocAdmin — icônes des boutons de création', () => {
  it('utilise deux icônes différentes pour nouvelle société et société démo', async () => {
    userMock.value = adminUser
    findAllMock.mockResolvedValue([])

    render(
      <MemoryRouter>
        <SocAdmin />
      </MemoryRouter>,
    )

    await waitFor(() => expect(document.getElementById('SocAdmin.nouvelle.societe')).not.toBeNull())
    const addBtn = document.getElementById('SocAdmin.nouvelle.societe') as HTMLButtonElement
    const demoBtn = document.getElementById('SocAdmin.societe.demo') as HTMLButtonElement
    expect(demoBtn).not.toBeNull()
    const addIcon = addBtn.querySelector('svg path')?.getAttribute('d')
    const demoIcon = demoBtn.querySelector('svg path')?.getAttribute('d')
    expect(addIcon).toBeTruthy()
    expect(demoIcon).toBeTruthy()
    expect(addIcon).not.toBe(demoIcon)
    expect(addBtn.style.backgroundColor).not.toBe(demoBtn.style.backgroundColor)
  })
})
})
