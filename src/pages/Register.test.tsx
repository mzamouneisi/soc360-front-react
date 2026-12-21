import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Register } from './Register'
import { DialogHost } from '../components/dialog'

const { searchSoc, registerSoc } = vi.hoisted(() => ({ searchSoc: vi.fn(), registerSoc: vi.fn() }))

vi.mock('../api/auth', () => ({
  authApi: {
    searchSoc,
    registerSoc,
  },
}))

function renderRegister() {
  return render(
    <MemoryRouter>
      <Register />
      <DialogHost />
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Register company search controls', () => {
  beforeEach(() => {
    searchSoc.mockReset()
    registerSoc.mockReset()
  })

  it('searches by company name and displays matching companies', async () => {
    searchSoc.mockResolvedValue([
      {
        name: 'VEOLIA WATER STI',
        infosWeb: null,
        siret: '35338571900433',
        codeNaf: '28.29B',
        gerant: null,
        categorieEntreprise: null,
        dateCreation: null,
        dateFermeture: null,
        website: null,
        street: null,
        zipCode: null,
        city: 'SAINT-MAURICE',
        country: 'FR',
      },
      {
        name: 'VEOLIA ENERGIE FRANCE',
        infosWeb: null,
        siret: '50886712400051',
        codeNaf: '35.30Z',
        gerant: null,
        categorieEntreprise: null,
        dateCreation: null,
        dateFermeture: null,
        website: null,
        street: null,
        zipCode: null,
        city: 'PARIS',
        country: 'FR',
      },
    ])

    const user = userEvent.setup()
    renderRegister()
    await user.type(screen.getByPlaceholderText('Ma société de conseil'), 'veolia')
    await user.click(screen.getByRole('button', { name: 'Rechercher' }))

    expect(searchSoc).toHaveBeenCalledWith('veolia', undefined)
    expect(await screen.findByText('VEOLIA WATER STI')).toBeInTheDocument()
  })

  it('leaves the website empty when no company is found', async () => {
    searchSoc.mockResolvedValue([])

    const user = userEvent.setup()
    renderRegister()
    await user.type(screen.getByPlaceholderText('Ma société de conseil'), 'Ma Société')
    await user.click(screen.getByRole('button', { name: 'Rechercher' }))

    expect(screen.getByLabelText('Site web')).toHaveValue('')
  })

  it('clears all form fields after confirmation', async () => {
    const user = userEvent.setup()
    renderRegister()
    await user.type(screen.getByPlaceholderText('Ma société de conseil'), 'Veolia')
    await user.type(screen.getByPlaceholderText('123 456 789 00012'), '123')
    await user.click(screen.getByRole('button', { name: 'Effacer' }))

    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('button', { name: 'Effacer' }))

    await waitFor(() => expect(screen.getByPlaceholderText('Ma société de conseil')).toHaveValue(''))
    expect(screen.getByPlaceholderText('123 456 789 00012')).toHaveValue('')
  })

  it('keeps the account credentials in the public registration payload', async () => {
    registerSoc.mockResolvedValue({ message: 'ok' })

    const user = userEvent.setup()
    renderRegister()
    await user.type(screen.getByPlaceholderText('Ma société de conseil'), 'Ma Société')
    await user.type(screen.getByPlaceholderText('Marie'), 'Marie')
    await user.type(screen.getByPlaceholderText('Durand'), 'Durand')
    await user.type(screen.getByPlaceholderText('marie.durand'), 'mdurand')
    await user.type(screen.getByPlaceholderText('marie.durand@exemple.fr'), 'mdurand@example.com')
    const passwordFields = screen.getAllByPlaceholderText('••••••••')
    await user.type(passwordFields[0], 'secret')
    await user.type(passwordFields[1], 'secret')
    await user.click(screen.getByRole('button', { name: 'Créer mon compte' }))

    expect(registerSoc).toHaveBeenCalledWith(expect.objectContaining({
      username: 'mdurand',
      email: 'mdurand@example.com',
      password: 'secret',
    }))
  }, 15000)

  it('affiche une icône d’avertissement si la société saisie est inconnue', async () => {
    searchSoc.mockResolvedValue([])

    const user = userEvent.setup()
    renderRegister()
    await user.type(screen.getByPlaceholderText('123 456 789 00012'), '12345678900011')

    await waitFor(
      () => expect(document.getElementById('Register.siret.optionnel.warning')).not.toBeNull(),
      { timeout: 2500 },
    )
    expect(searchSoc).toHaveBeenCalledWith(undefined, '12345678900011')
  }, 15000)

  it('filtre les caractères non numériques du code postal si le pays est la France', async () => {
    renderRegister()
    const postal = document.getElementById('Register.code.postal.input') as HTMLInputElement
    fireEvent.change(postal, { target: { value: '75AB001' } })
    expect(postal.value).toBe('75001')
    fireEvent.change(document.getElementById('Register.pays.input') as HTMLInputElement, {
      target: { value: 'Canada' },
    })
    fireEvent.change(postal, { target: { value: 'H2X 1Y4' } })
    expect(postal.value).toBe('H2X 1Y4')
  })

  it('ordonne les champs d’adresse : pays, code postal, ville, rue', () => {
    renderRegister()
    const ids = [
      'Register.pays.input',
      'Register.code.postal.input',
      'Register.ville.input',
      'Register.rue.input',
    ]
    const elements = ids.map((id) => document.getElementById(id) as HTMLElement)
    for (let i = 0; i < elements.length - 1; i++) {
      expect(elements[i].compareDocumentPosition(elements[i + 1]) & Node.DOCUMENT_POSITION_FOLLOWING)
        .toBeTruthy()
    }
  })

  it('contrôle les champs d’adresse à la sortie du champ (ville/rue inconnues)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: true,
      json: async () => ({ features: [] }),
    })))

    renderRegister()
    fireEvent.change(document.getElementById('Register.pays.input') as HTMLInputElement, {
      target: { value: 'France' },
    })
    fireEvent.change(document.getElementById('Register.code.postal.input') as HTMLInputElement, {
      target: { value: '75001' },
    })
    const city = document.getElementById('Register.ville.input') as HTMLInputElement
    const street = document.getElementById('Register.rue.input') as HTMLInputElement
    fireEvent.change(city, { target: { value: 'VilleInconnue' } })
    fireEvent.blur(city)
    await waitFor(() => expect(document.getElementById('Register.ville.warning')).not.toBeNull())

    fireEvent.change(street, { target: { value: 'Rue Inconnue' } })
    fireEvent.blur(street)
    await waitFor(() => expect(document.getElementById('Register.rue.warning')).not.toBeNull())
    expect(document.getElementById('Register.pays.valid')).not.toBeNull()
    expect(document.getElementById('Register.code.postal.valid')).not.toBeNull()
  })
})
