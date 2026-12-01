import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { Clients } from './Clients'

const { findAllMock, createMock, socsFindAllMock } = vi.hoisted(() => ({
  findAllMock: vi.fn().mockResolvedValue([]),
  createMock: vi.fn().mockResolvedValue({}),
  socsFindAllMock: vi.fn().mockResolvedValue([{ id: 10, name: 'SOC' }]),
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, role: 'RESPONSIBLE_SOC', socId: 10 } }),
}))

vi.mock('../soc/SocContext', () => ({
  useSoc: () => ({ selectedSocId: 10, socs: [{ id: 10, name: 'SOC' }] }),
}))

vi.mock('../api/clients', () => ({
  clientsApi: {
    findAll: findAllMock,
    create: createMock,
    update: vi.fn(),
    delete: vi.fn(),
  },
}))

vi.mock('../api/socs', () => ({
  socsApi: { findAll: socsFindAllMock },
}))

vi.mock('../components/dialog', () => ({
  dialog: {
    confirm: vi.fn().mockResolvedValue(true),
    success: vi.fn(),
    error: vi.fn(),
  },
}))

afterEach(() => {
  vi.clearAllMocks()
  findAllMock.mockResolvedValue([])
  createMock.mockResolvedValue({})
  socsFindAllMock.mockResolvedValue([{ id: 10, name: 'SOC' }])
})

async function openBlankForm() {
  render(<Clients />)
  await waitFor(() => expect(document.getElementById('Clients.nouveau.client')).not.toBeNull())
  fireEvent.click(document.getElementById('Clients.nouveau.client') as HTMLElement)
}

async function openCreateForm() {
  await openBlankForm()
  fireEvent.change(document.getElementById('Clients.societe.associee.select') as HTMLSelectElement, {
    target: { value: '10' },
  })
  fireEvent.change(document.getElementById('Clients.nom.du.client.input') as HTMLInputElement, {
    target: { value: 'Client test' },
  })
}

describe('Clients — contrôles de saisie', () => {
  it('affiche des flags vert/rouge pour l’email et le téléphone', async () => {
    await openBlankForm()

    expect(document.getElementById('Clients.e.mail.du.contact.invalid')).toBeNull()
    expect(document.getElementById('Clients.telephone.invalid')).toBeNull()
    expect(document.getElementById('Clients.e.mail.du.contact.valid')).toBeNull()
    expect(document.getElementById('Clients.telephone.valid')).toBeNull()

    fireEvent.change(document.getElementById('Clients.e.mail.du.contact.input') as HTMLInputElement, {
      target: { value: 'contact@test.fr' },
    })
    fireEvent.change(document.getElementById('Clients.telephone.input') as HTMLInputElement, {
      target: { value: '06 12 34 56 78' },
    })

    await waitFor(() =>
      expect(document.getElementById('Clients.e.mail.du.contact.valid')).not.toBeNull(),
    )
    expect(document.getElementById('Clients.telephone.valid')).not.toBeNull()

    fireEvent.change(document.getElementById('Clients.e.mail.du.contact.input') as HTMLInputElement, {
      target: { value: 'bad' },
    })
    fireEvent.change(document.getElementById('Clients.telephone.input') as HTMLInputElement, {
      target: { value: '------' },
    })

    await waitFor(() =>
      expect(document.getElementById('Clients.e.mail.du.contact.invalid')).not.toBeNull(),
    )
    expect(document.getElementById('Clients.telephone.invalid')).not.toBeNull()
  })

  it('marque les champs obligatoires et bloque la création tant qu’ils sont vides', async () => {
    await openBlankForm()

    expect(document.getElementById('Clients.nom.du.client.required')).not.toBeNull()
    expect(document.getElementById('Clients.societe.associee.required')).not.toBeNull()
    const nameInput = document.getElementById('Clients.nom.du.client.input') as HTMLInputElement
    const socSelect = document.getElementById('Clients.societe.associee.select') as HTMLSelectElement
    const create = document.getElementById('common.create') as HTMLButtonElement
    const label = document.getElementById('Clients.nom.du.client') as HTMLElement
    expect((label.textContent?.match(/\*/g) ?? []).length).toBe(1)
    const socLabel = document.getElementById('Clients.societe.associee') as HTMLElement
    expect((socLabel.textContent?.match(/\*/g) ?? []).length).toBe(1)
    expect(create.disabled).toBe(true)

    fireEvent.change(nameInput, { target: { value: 'Client test' } })
    expect((document.getElementById('common.create') as HTMLButtonElement).disabled).toBe(true)

    fireEvent.change(socSelect, { target: { value: '10' } })
    expect((document.getElementById('common.create') as HTMLButtonElement).disabled).toBe(false)
  })

  it('filtre les sociétés et affiche la société sélectionnée en lecture seule', async () => {
    socsFindAllMock.mockResolvedValue([
      {
        id: 10,
        name: 'Alpha Corp',
        gerant: 'Jean',
        siret: '123',
        codeNaf: '6201Z',
        website: 'alpha.fr',
        address: { street: '1 rue', zipCode: '75001', city: 'Paris', country: 'France' },
      },
      { id: 20, name: 'Beta Corp', address: null },
    ])

    await openBlankForm()
    const select = document.getElementById('Clients.societe.associee.select') as HTMLSelectElement
    await waitFor(() => expect(select.options.length).toBeGreaterThan(1))

    fireEvent.change(document.getElementById('Clients.societe.recherche.input') as HTMLInputElement, {
      target: { value: 'Alpha' },
    })
    const options = Array.from(select.options).map((option) => option.textContent)
    expect(options).toContain('Alpha Corp')
    expect(options).not.toContain('Beta Corp')

    fireEvent.change(select, { target: { value: '10' } })
    await waitFor(() => expect(document.getElementById('Clients.societe.details.nom')).toHaveTextContent('Alpha Corp'))
    expect(document.getElementById('Clients.societe.details.adresse')).toHaveTextContent('Paris')
    expect((document.getElementById('Clients.societe.associee.readonly.input') as HTMLInputElement).value).toBe('Alpha Corp')
    expect(document.getElementById('Clients.societe.parente.form.select')).toBeNull()
    expect(document.getElementById('Clients.adresse.input')).toBeNull()
  })

  it('coche Edit par défaut à la création et masque la recherche quand on décoche', async () => {
    await openBlankForm()

    const readonly = document.getElementById('Clients.societe.associee.readonly.input') as HTMLInputElement
    const edit = document.getElementById('Clients.societe.edit.input') as HTMLInputElement
    expect(readonly.readOnly).toBe(true)
    expect(edit.checked).toBe(true)
    expect(document.getElementById('Clients.societe.recherche.input')).not.toBeNull()
    expect(document.getElementById('Clients.societe.associee.select')).not.toBeNull()

    fireEvent.click(edit)
    expect(document.getElementById('Clients.societe.recherche.input')).toBeNull()
    expect(document.getElementById('Clients.societe.associee.select')).toBeNull()

    fireEvent.click(edit)
    expect(document.getElementById('Clients.societe.recherche.input')).not.toBeNull()
  })

  it('refuse un email invalide', async () => {
    await openCreateForm()
    fireEvent.change(document.getElementById('Clients.e.mail.du.contact.input') as HTMLInputElement, {
      target: { value: 'pas-un-email' },
    })
    fireEvent.click(document.getElementById('common.create') as HTMLElement)

    await waitFor(() =>
      expect(document.getElementById('Clients.formError')?.textContent).toContain(
        'Clients.email.invalid',
      ),
    )
    expect(createMock).not.toHaveBeenCalled()
  })

  it('refuse un téléphone invalide', async () => {
    await openCreateForm()
    fireEvent.change(document.getElementById('Clients.e.mail.du.contact.input') as HTMLInputElement, {
      target: { value: 'contact@test.fr' },
    })
    fireEvent.change(document.getElementById('Clients.telephone.input') as HTMLInputElement, {
      target: { value: '------' },
    })
    fireEvent.click(document.getElementById('common.create') as HTMLElement)

    await waitFor(() =>
      expect(document.getElementById('Clients.formError')?.textContent).toContain(
        'Clients.phone.invalid',
      ),
    )
    expect(createMock).not.toHaveBeenCalled()
  })

  it('accepte un email et un téléphone valides', async () => {
    await openCreateForm()
    fireEvent.change(document.getElementById('Clients.e.mail.du.contact.input') as HTMLInputElement, {
      target: { value: 'contact@test.fr' },
    })
    fireEvent.change(document.getElementById('Clients.telephone.input') as HTMLInputElement, {
      target: { value: '06 12 34 56 78' },
    })
    fireEvent.click(document.getElementById('common.create') as HTMLElement)

    await waitFor(() => expect(createMock).toHaveBeenCalled())
    expect(createMock).toHaveBeenCalledWith(expect.objectContaining({
      contactEmail: 'contact@test.fr',
      contactPhone: '06 12 34 56 78',
    }))
  })
})
