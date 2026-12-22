import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { Suppliers } from './Suppliers'

const { roleMock, findAllMock, createMock, addNoteMock, deleteNoteMock, socsFindAllMock } = vi.hoisted(() => ({
  roleMock: { value: 'RESPONSIBLE_SOC' },
  findAllMock: vi.fn().mockResolvedValue([]),
  createMock: vi.fn().mockResolvedValue({}),
  addNoteMock: vi.fn(),
  deleteNoteMock: vi.fn(),
  socsFindAllMock: vi.fn().mockResolvedValue([{ id: 10, name: 'SOC' }]),
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, role: roleMock.value, socId: 10, pageSize: 3 } }),
}))

vi.mock('../soc/SocContext', () => ({
  useSoc: () => ({ selectedSocId: 10, socs: [{ id: 10, name: 'SOC' }] }),
}))

vi.mock('../api/suppliers', () => ({
  suppliersApi: {
    findAll: findAllMock,
    create: createMock,
    update: vi.fn(),
    delete: vi.fn(),
    addNote: addNoteMock,
    deleteNote: deleteNoteMock,
  },
}))

vi.mock('../api/socs', () => ({
  socsApi: { findAll: socsFindAllMock },
}))

vi.mock('../lib/useDynamicTranslate', () => ({
  useDynamicTranslate: () => (value: string) => value,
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
  roleMock.value = 'RESPONSIBLE_SOC'
  findAllMock.mockResolvedValue([])
  createMock.mockResolvedValue({})
  addNoteMock.mockReset()
  deleteNoteMock.mockReset()
  socsFindAllMock.mockResolvedValue([{ id: 10, name: 'SOC' }])
})

async function openCreateForm() {
  render(<Suppliers />)
  await waitFor(() => expect(document.getElementById('Suppliers.nouveau.fournisseur')).not.toBeNull())
  fireEvent.click(document.getElementById('Suppliers.nouveau.fournisseur') as HTMLElement)
  fireEvent.change(document.getElementById('Suppliers.societe.associee.select') as HTMLSelectElement, {
    target: { value: '10' },
  })
  fireEvent.change(document.getElementById('Suppliers.nom.du.fournisseur.input') as HTMLInputElement, {
    target: { value: 'Fournisseur test' },
  })
}

describe('Suppliers — contrôles de saisie', () => {
  it('affiche des flags vert/rouge pour l’email et le téléphone', async () => {
    render(<Suppliers />)
    await waitFor(() => expect(document.getElementById('Suppliers.nouveau.fournisseur')).not.toBeNull())
    fireEvent.click(document.getElementById('Suppliers.nouveau.fournisseur') as HTMLElement)

    expect(document.getElementById('Suppliers.e.mail.du.contact.invalid')).toBeNull()
    expect(document.getElementById('Suppliers.telephone.invalid')).toBeNull()
    expect(document.getElementById('Suppliers.e.mail.du.contact.valid')).toBeNull()
    expect(document.getElementById('Suppliers.telephone.valid')).toBeNull()

    fireEvent.change(document.getElementById('Suppliers.e.mail.du.contact.input') as HTMLInputElement, {
      target: { value: 'contact@test.fr' },
    })
    fireEvent.change(document.getElementById('Suppliers.telephone.input') as HTMLInputElement, {
      target: { value: '06 12 34 56 78' },
    })

    await waitFor(() =>
      expect(document.getElementById('Suppliers.e.mail.du.contact.valid')).not.toBeNull(),
    )
    expect(document.getElementById('Suppliers.telephone.valid')).not.toBeNull()

    fireEvent.change(document.getElementById('Suppliers.e.mail.du.contact.input') as HTMLInputElement, {
      target: { value: 'bad' },
    })
    fireEvent.change(document.getElementById('Suppliers.telephone.input') as HTMLInputElement, {
      target: { value: '------' },
    })

    await waitFor(() =>
      expect(document.getElementById('Suppliers.e.mail.du.contact.invalid')).not.toBeNull(),
    )
    expect(document.getElementById('Suppliers.telephone.invalid')).not.toBeNull()
  })

  it('marque les champs obligatoires et bloque la création tant qu’ils sont vides', async () => {
    render(<Suppliers />)
    await waitFor(() => expect(document.getElementById('Suppliers.nouveau.fournisseur')).not.toBeNull())
    fireEvent.click(document.getElementById('Suppliers.nouveau.fournisseur') as HTMLElement)

    expect(document.getElementById('Suppliers.nom.du.fournisseur.required')).not.toBeNull()
    expect(document.getElementById('Suppliers.societe.associee.required')).not.toBeNull()
    const nameInput = document.getElementById('Suppliers.nom.du.fournisseur.input') as HTMLInputElement
    const socSelect = document.getElementById('Suppliers.societe.associee.select') as HTMLSelectElement
    const create = document.getElementById('common.create') as HTMLButtonElement
    const label = document.getElementById('Suppliers.nom.du.fournisseur') as HTMLElement
    expect((label.textContent?.match(/\*/g) ?? []).length).toBe(1)
    const socLabel = document.getElementById('Suppliers.societe.associee') as HTMLElement
    expect((socLabel.textContent?.match(/\*/g) ?? []).length).toBe(1)
    expect(create.disabled).toBe(true)

    fireEvent.change(nameInput, { target: { value: 'Fournisseur test' } })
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

    render(<Suppliers />)
    await waitFor(() => expect(document.getElementById('Suppliers.nouveau.fournisseur')).not.toBeNull())
    fireEvent.click(document.getElementById('Suppliers.nouveau.fournisseur') as HTMLElement)
    const select = document.getElementById('Suppliers.societe.associee.select') as HTMLSelectElement
    await waitFor(() => expect(select.options.length).toBeGreaterThan(1))

    fireEvent.change(document.getElementById('Suppliers.societe.recherche.input') as HTMLInputElement, {
      target: { value: 'Alpha' },
    })
    const options = Array.from(select.options).map((option) => option.textContent)
    expect(options).toContain('Alpha Corp')
    expect(options).not.toContain('Beta Corp')

    fireEvent.change(select, { target: { value: '10' } })
    await waitFor(() => expect(document.getElementById('Suppliers.societe.details.nom')).toHaveTextContent('Alpha Corp'))
    expect(document.getElementById('Suppliers.societe.details.adresse')).toHaveTextContent('Paris')
    expect((document.getElementById('Suppliers.societe.associee.readonly.input') as HTMLInputElement).value).toBe('Alpha Corp')
    expect(document.getElementById('Clients.societe.parente.form.select')).toBeNull()
  })

  it('coche Edit par défaut à la création et masque la recherche quand on décoche', async () => {
    render(<Suppliers />)
    await waitFor(() => expect(document.getElementById('Suppliers.nouveau.fournisseur')).not.toBeNull())
    fireEvent.click(document.getElementById('Suppliers.nouveau.fournisseur') as HTMLElement)

    const readonly = document.getElementById('Suppliers.societe.associee.readonly.input') as HTMLInputElement
    const edit = document.getElementById('Suppliers.societe.edit.input') as HTMLInputElement
    expect(readonly.readOnly).toBe(true)
    expect(edit.checked).toBe(true)
    expect(document.getElementById('Suppliers.societe.recherche.input')).not.toBeNull()
    expect(document.getElementById('Suppliers.societe.associee.select')).not.toBeNull()

    fireEvent.click(edit)
    expect(document.getElementById('Suppliers.societe.recherche.input')).toBeNull()
    expect(document.getElementById('Suppliers.societe.associee.select')).toBeNull()

    fireEvent.click(edit)
    expect(document.getElementById('Suppliers.societe.recherche.input')).not.toBeNull()
  })

  it('refuse un email invalide', async () => {
    await openCreateForm()
    fireEvent.change(document.getElementById('Suppliers.e.mail.du.contact.input') as HTMLInputElement, {
      target: { value: 'pas-un-email' },
    })
    fireEvent.click(document.getElementById('common.create') as HTMLElement)

    await waitFor(() =>
      expect(document.getElementById('Suppliers.formError')?.textContent).toContain(
        'Suppliers.email.invalid',
      ),
    )
    expect(createMock).not.toHaveBeenCalled()
  })

  it('refuse un téléphone invalide', async () => {
    await openCreateForm()
    fireEvent.change(document.getElementById('Suppliers.e.mail.du.contact.input') as HTMLInputElement, {
      target: { value: 'contact@test.fr' },
    })
    fireEvent.change(document.getElementById('Suppliers.telephone.input') as HTMLInputElement, {
      target: { value: '------' },
    })
    fireEvent.click(document.getElementById('common.create') as HTMLElement)

    await waitFor(() =>
      expect(document.getElementById('Suppliers.formError')?.textContent).toContain(
        'Suppliers.phone.invalid',
      ),
    )
    expect(createMock).not.toHaveBeenCalled()
  })

  it('accepte un email et un téléphone valides', async () => {
    await openCreateForm()
    fireEvent.change(document.getElementById('Suppliers.e.mail.du.contact.input') as HTMLInputElement, {
      target: { value: 'contact@test.fr' },
    })
    fireEvent.change(document.getElementById('Suppliers.telephone.input') as HTMLInputElement, {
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

describe('Suppliers — notes', () => {
  const supplierWithNotes = {
    id: 5,
    name: 'Fournisseur notes',
    contactName: null,
    contactEmail: null,
    contactPhone: null,
    notes: null,
    soc: { id: 10, name: 'SOC' },
    socParent: { id: 10, name: 'SOC' },
    active: true,
    lastNoteDate: '2026-11-07',
    noteHistory: Array.from({ length: 4 }, (_, index) => ({
      id: index + 1,
      noteDate: `2026-11-0${7 - index}`,
      content: `Note fournisseur ${index + 1}`,
      color: null,
      eventType: null,
      author: null,
      createdAt: '2026-11-01T08:00:00Z',
    })),
  }

  it('affiche deux onglets et pagine l’historique des notes', async () => {
    findAllMock.mockResolvedValue([supplierWithNotes])
    render(<Suppliers />)
    await waitFor(() => expect(document.getElementById('Suppliers.supplier.5.edit')).not.toBeNull())
    fireEvent.click(document.getElementById('Suppliers.supplier.5.edit') as HTMLElement)

    expect(document.getElementById('Suppliers.tab.data')).toHaveAttribute('aria-selected', 'true')
    fireEvent.click(document.getElementById('Suppliers.tab.notes') as HTMLElement)
    expect(document.getElementById('Suppliers.tab.notes')).toHaveAttribute('aria-selected', 'true')
    expect(document.getElementById('Suppliers.notes.page')).toHaveTextContent('1 / 2')
    expect(document.getElementById('Suppliers.notes.1.content')).toHaveTextContent('Note fournisseur 1')

    fireEvent.click(document.getElementById('Suppliers.notes.next') as HTMLElement)
    expect(document.getElementById('Suppliers.notes.4.content')).toHaveTextContent('Note fournisseur 4')
  })

  it('ajoute une note depuis l’onglet Notes', async () => {
    findAllMock.mockResolvedValue([supplierWithNotes])
    addNoteMock.mockResolvedValue({
      ...supplierWithNotes,
      noteHistory: [{
        id: 100,
        noteDate: '2026-11-08',
        content: 'Nouvelle note fournisseur',
        color: null,
        eventType: null,
        author: null,
        createdAt: '2026-11-08T08:00:00Z',
      }, ...supplierWithNotes.noteHistory],
    })
    render(<Suppliers />)
    await waitFor(() => expect(document.getElementById('Suppliers.supplier.5.edit')).not.toBeNull())
    fireEvent.click(document.getElementById('Suppliers.supplier.5.edit') as HTMLElement)
    fireEvent.click(document.getElementById('Suppliers.tab.notes') as HTMLElement)
    fireEvent.change(document.getElementById('Suppliers.noteContent.input') as HTMLTextAreaElement, {
      target: { value: 'Nouvelle note fournisseur' },
    })
    fireEvent.submit(document.getElementById('Suppliers.notes.form') as HTMLFormElement)

    await waitFor(() => expect(addNoteMock).toHaveBeenCalledWith(5, expect.objectContaining({
      content: 'Nouvelle note fournisseur',
    })))
    expect(document.getElementById('Suppliers.notes.100.content')).toHaveTextContent('Nouvelle note fournisseur')
  })

  it('affiche un message dans Notes pour un fournisseur non encore enregistré', async () => {
    render(<Suppliers />)
    await waitFor(() => expect(document.getElementById('Suppliers.nouveau.fournisseur')).not.toBeNull())
    fireEvent.click(document.getElementById('Suppliers.nouveau.fournisseur') as HTMLElement)
    fireEvent.click(document.getElementById('Suppliers.tab.notes') as HTMLElement)
    expect(document.getElementById('Suppliers.notes.saveFirst')).not.toBeNull()
  })


  it('autorise un manager à créer un fournisseur', async () => {
    roleMock.value = 'MANAGER'
    render(<Suppliers />)
    await waitFor(() => expect(document.getElementById('Suppliers.nouveau.fournisseur')).not.toBeNull())
  })
})
