import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { Tables } from './Tables'
import { DialogHost } from '../components/dialog'
import type { UserDto } from '../api/types'

const { listMock, getLinesMock, getColumnsMock, executeSqlMock, getRelationsMock, userMock, dependenciesMock, deleteDependencyMock, deleteAllDependenciesMock, deleteUserMock } =
  vi.hoisted(() => ({
    listMock: vi.fn(),
    getLinesMock: vi.fn(),
    getColumnsMock: vi.fn(),
    executeSqlMock: vi.fn(),
    getRelationsMock: vi.fn(),
    dependenciesMock: vi.fn(),
    deleteDependencyMock: vi.fn(),
    deleteAllDependenciesMock: vi.fn(),
    deleteUserMock: vi.fn(),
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

vi.mock('../api/tables', () => ({
  tablesApi: {
    list: listMock,
    getLines: getLinesMock,
    getColumns: getColumnsMock,
    executeSql: executeSqlMock,
    getRelations: getRelationsMock,
  },
}))

vi.mock('../api/consultants', () => ({
  consultantsApi: {
    dependencies: dependenciesMock,
    deleteDependency: deleteDependencyMock,
    deleteAllDependencies: deleteAllDependenciesMock,
    delete: deleteUserMock,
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
  socId: 5,
  socName: 'SOC Test',
  consultantId: null,
  mustChangePassword: false,
  lastLoginAt: null,
  pageSize: 5,
} as UserDto

afterEach(() => {
  vi.clearAllMocks()
  userMock.value = null as unknown as UserDto
})

function renderPage() {
  return render(
    <MemoryRouter>
      <Tables />
      <DialogHost />
    </MemoryRouter>,
  )
}

describe('Tables', () => {
  it('affiche la liste recherchable et la structure de la table sélectionnée', async () => {
    userMock.value = adminUser
    listMock.mockResolvedValue(['company', 'user_account'])
    getRelationsMock.mockResolvedValue([])
    getLinesMock.mockResolvedValue([{ ID: 1, NAME: 'Acme' }])
    getColumnsMock.mockResolvedValue([
      { columnName: 'ID', dataType: 'BIGINT', nullable: false, size: 19, defaultValue: '0' },
      { columnName: 'NAME', dataType: 'VARCHAR', nullable: false, size: 255, defaultValue: null },
    ])

    renderPage()

    expect(await screen.findByRole('button', { name: 'company' })).toBeInTheDocument()
    fireEvent.change(screen.getByPlaceholderText('Rechercher une table'), {
      target: { value: 'user' },
    })
    expect(screen.queryByRole('button', { name: 'company' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'user_account' })).toBeInTheDocument()

    fireEvent.change(screen.getByPlaceholderText('Rechercher une table'), {
      target: { value: '' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'company' }))

    await waitFor(() =>
      expect(document.getElementById('Tables.left.title')?.textContent).toBe('company (1)'),
    )
    expect(getLinesMock).toHaveBeenCalledWith('company')
    expect(getColumnsMock).toHaveBeenCalledWith('company')
    fireEvent.click(document.getElementById('Tables.tab.structure') as HTMLElement)
    expect(document.getElementById('Tables.nb.colonnes')).toHaveTextContent('2 colonne(s)')
    expect(document.getElementById('Tables.tab.structure')).not.toBeNull()
    expect(document.getElementById('Tables.structure.header')).toHaveClass('sticky')
    expect(document.getElementById('Tables.structure.header')?.closest('table')).toHaveClass('structure-table')
    const structureHeaderCell = document.getElementById('Tables.structure.colonne') as HTMLElement
    expect(structureHeaderCell.style.color).toBe('#1d4ed8')
    expect(structureHeaderCell.style.backgroundColor).toBe('#ffffff')
    expect(document.getElementById('Tables.structure.scroll')).toHaveClass('overflow-auto')
    expect(document.getElementById('Tables.structure.row.ID.index')?.textContent).toBe('1')
    expect(document.getElementById('Tables.structure.row.NAME.index')?.textContent).toBe('2')
    expect(document.getElementById('Tables.structure.row.NAME.type')?.textContent).toBe('VARCHAR')
    expect(document.getElementById('Tables.structure.row.NAME.size')?.textContent).toBe('255')
  })

  it('ouvre la ligne dans une popup au clic', async () => {
    userMock.value = adminUser
    listMock.mockResolvedValue(['company'])
    getRelationsMock.mockResolvedValue([])
    getLinesMock.mockResolvedValue([{ ID: 1, NAME: 'Acme' }])
    getColumnsMock.mockResolvedValue([
      { columnName: 'ID', dataType: 'BIGINT', nullable: false, size: 19, defaultValue: null },
      { columnName: 'NAME', dataType: 'VARCHAR', nullable: false, size: 255, defaultValue: null },
    ])

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'company' }))
    fireEvent.click(await screen.findByText('Acme'))

    expect(await screen.findByText('Modifier la ligne — company')).toBeInTheDocument()
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('affiche ou masque la colonne gauche', async () => {
    userMock.value = adminUser
    listMock.mockResolvedValue(['company'])
    getRelationsMock.mockResolvedValue([])

    renderPage()

    await screen.findByRole('button', { name: 'company' })
    expect(document.getElementById('Tables.left.panel')).not.toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Masquer la colonne des tables' }))
    expect(document.getElementById('Tables.left.panel')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Afficher la colonne des tables' }))
    expect(document.getElementById('Tables.left.panel')).not.toBeNull()
  })

  it('pré-remplit la console SQL et affiche le nombre de lignes affectées', async () => {
    userMock.value = adminUser
    listMock.mockResolvedValue(['company'])
    getRelationsMock.mockResolvedValue([])
    getLinesMock.mockResolvedValue([{ ID: 1 }])
    getColumnsMock.mockResolvedValue([
      { columnName: 'ID', dataType: 'BIGINT', nullable: false, size: 19, defaultValue: null },
    ])
    executeSqlMock.mockResolvedValue({
      query: false,
      rows: [],
      affectedRows: 3,
      command: 'UPDATE',
    })

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'company' }))
    fireEvent.click(await screen.findByRole('button', { name: 'SQL' }))

    const consoleInput = screen.getByDisplayValue('SELECT * FROM company;')
    fireEvent.change(consoleInput, { target: { value: "UPDATE company SET name = 'x';" } })
    fireEvent.click(screen.getByRole('button', { name: 'Exécuter' }))

    await waitFor(() =>
      expect(executeSqlMock).toHaveBeenCalledWith("UPDATE company SET name = 'x';"),
    )
    expect(await screen.findByText('3 ligne(s) mise(s) à jour')).toBeInTheDocument()
  })

  it('copie la structure de la table dans le presse-papiers', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
    userMock.value = adminUser
    listMock.mockResolvedValue(['company'])
    getRelationsMock.mockResolvedValue([])
    getLinesMock.mockResolvedValue([{ ID: 1, NAME: 'Acme' }])
    getColumnsMock.mockResolvedValue([
      { columnName: 'ID', dataType: 'BIGINT', nullable: false, size: 19, defaultValue: '0' },
      { columnName: 'NAME', dataType: 'VARCHAR', nullable: false, size: 255, defaultValue: null },
    ])

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'company' }))
    await waitFor(() => expect(document.getElementById('Tables.tab.structure')).not.toBeNull())
    fireEvent.click(document.getElementById('Tables.tab.structure') as HTMLElement)
    await waitFor(() =>
      expect((document.getElementById('Tables.copier.la.structure') as HTMLButtonElement).disabled).toBe(false),
    )
    fireEvent.click(document.getElementById('Tables.copier.la.structure') as HTMLElement)

    await waitFor(() => expect(writeText).toHaveBeenCalledWith(
      'Table: company\nColonne\tType\tTaille\tValeur par défaut\nID\tBIGINT\t19\t0\nNAME\tVARCHAR\t255\t',
    ))
    expect(await screen.findByText('Structure copiée !')).toBeInTheDocument()
  })

  it('génère les modèles count, update et delete à la fin du SQL et ajoute une aide sur Exécuter', async () => {
    userMock.value = adminUser
    listMock.mockResolvedValue(['company'])
    getRelationsMock.mockResolvedValue([])
    getLinesMock.mockResolvedValue([{ ID: 1, NOM: 'Acme' }])
    getColumnsMock.mockResolvedValue([
      { columnName: 'ID', dataType: 'BIGINT', nullable: false, size: 19, defaultValue: null },
    ])

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'company' }))
    fireEvent.click(await screen.findByRole('button', { name: 'SQL' }))
    const textarea = document.getElementById('Tables.sql.textarea') as HTMLTextAreaElement

    expect(screen.getByRole('button', { name: 'Exécuter' })).toHaveAttribute('title', expect.stringContaining('Ctrl+Entrée'))
    expect(screen.getByRole('button', { name: 'Exécuter' })).toHaveAttribute('title', expect.stringContaining('--'))

    fireEvent.click(document.getElementById('Tables.sql.count') as HTMLElement)
    expect(textarea.value).toBe('SELECT * FROM company;\nselect count(*) from company;')

    fireEvent.click(document.getElementById('Tables.sql.update') as HTMLElement)
    expect(textarea.value).toBe('SELECT * FROM company;\nselect count(*) from company;\nupdate company set ...;')

    fireEvent.change(textarea, { target: { value: 'select 1;' } })
    fireEvent.click(document.getElementById('Tables.sql.delete') as HTMLElement)
    expect(textarea.value).toBe('select 1;\ndelete from company where ...;')

    fireEvent.change(textarea, { target: { value: '' } })
    fireEvent.click(document.getElementById('Tables.sql.select') as HTMLElement)
    expect(textarea.value).toBe('select * from company where ...;')
  })

  it('conserve le dernier onglet sélectionné lors du changement de table', async () => {
    userMock.value = adminUser
    listMock.mockResolvedValue(['company', 'user_account'])
    getRelationsMock.mockResolvedValue([])
    getLinesMock.mockResolvedValue([{ ID: 1 }])
    getColumnsMock.mockResolvedValue([
      { columnName: 'ID', dataType: 'BIGINT', nullable: false, size: 19, defaultValue: null },
    ])

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'company' }))
    await waitFor(() => expect(document.getElementById('Tables.tab.sql')).not.toBeNull())
    fireEvent.click(document.getElementById('Tables.tab.sql') as HTMLElement)
    expect(screen.getByDisplayValue('SELECT * FROM company;')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'user_account' }))
    await waitFor(() =>
      expect(document.getElementById('Tables.left.title')?.textContent).toBe('user_account (1)'),
    )
    expect(screen.getByDisplayValue('SELECT * FROM user_account;')).toBeInTheDocument()
    expect(document.getElementById('Tables.sql.textarea')).not.toBeNull()
  })

  it('exécute le SQL avec Ctrl+Entrée', async () => {
    userMock.value = adminUser
    listMock.mockResolvedValue(['company'])
    getRelationsMock.mockResolvedValue([])
    getLinesMock.mockResolvedValue([{ ID: 1 }])
    getColumnsMock.mockResolvedValue([
      { columnName: 'ID', dataType: 'BIGINT', nullable: false, size: 19, defaultValue: null },
    ])
    executeSqlMock.mockResolvedValue({
      query: false,
      rows: [],
      affectedRows: 2,
      command: 'UPDATE',
    })

    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'company' }))
    fireEvent.click(await screen.findByRole('button', { name: 'SQL' }))
    const consoleInput = screen.getByDisplayValue('SELECT * FROM company;')
    fireEvent.change(consoleInput, { target: { value: "UPDATE company SET name = 'x';" } })
    fireEvent.keyDown(consoleInput, { key: 'Enter', ctrlKey: true })

    await waitFor(() =>
      expect(executeSqlMock).toHaveBeenCalledWith("UPDATE company SET name = 'x';"),
    )
    expect(await screen.findByText('2 ligne(s) mise(s) à jour')).toBeInTheDocument()
    expect(document.getElementById('Tables.sql.ctrlEnter')).toHaveTextContent('Ctrl+Entrée pour exécuter')
  })

  it('supprime un utilisateur via l arborescence des objets lies', async () => {
    userMock.value = adminUser
    listMock.mockResolvedValue(['user_account'])
    getRelationsMock.mockResolvedValue([])
    getLinesMock.mockResolvedValue([
      { ID: 262, USERNAME: 'jdoe', FIRST_NAME: 'Jean', LAST_NAME: 'Dupont' },
    ])
    getColumnsMock.mockResolvedValue([
      { columnName: 'ID', dataType: 'BIGINT', nullable: false, size: 19, defaultValue: null },
      { columnName: 'USERNAME', dataType: 'VARCHAR', nullable: false, size: 50, defaultValue: null },
      { columnName: 'FIRST_NAME', dataType: 'VARCHAR', nullable: false, size: 60, defaultValue: null },
      { columnName: 'LAST_NAME', dataType: 'VARCHAR', nullable: false, size: 60, defaultValue: null },
    ])
    dependenciesMock.mockResolvedValue([
      { type: 'unavailability', id: 5, label: 'Indisponibilité du 2026-11-02' },
    ])

    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'user_account' }))
    await screen.findByText('jdoe')
    fireEvent.click(document.getElementById('Tables.supprimer')!)

    expect(await screen.findByText('Indisponibilité du 2026-11-02')).toBeInTheDocument()
    expect(dependenciesMock).toHaveBeenCalledWith(262)
    expect(document.getElementById('Consultants.dependances.supprimer.utilisateur')).toBeDisabled()
  })

  it('propose le bouton Supprimer dans le formulaire d edition d un utilisateur', async () => {
    userMock.value = adminUser
    listMock.mockResolvedValue(['user_account'])
    getRelationsMock.mockResolvedValue([])
    getLinesMock.mockResolvedValue([
      { ID: 262, USERNAME: 'jdoe', FIRST_NAME: 'Jean', LAST_NAME: 'Dupont' },
    ])
    getColumnsMock.mockResolvedValue([
      { columnName: 'ID', dataType: 'BIGINT', nullable: false, size: 19, defaultValue: null },
      { columnName: 'USERNAME', dataType: 'VARCHAR', nullable: false, size: 50, defaultValue: null },
      { columnName: 'FIRST_NAME', dataType: 'VARCHAR', nullable: false, size: 60, defaultValue: null },
      { columnName: 'LAST_NAME', dataType: 'VARCHAR', nullable: false, size: 60, defaultValue: null },
    ])
    dependenciesMock.mockResolvedValue([])

    renderPage()
    fireEvent.click(await screen.findByRole('button', { name: 'user_account' }))
    fireEvent.click(await screen.findByText('jdoe'))

    const deleteButton = document.getElementById('Tables.supprimer.utilisateur')
    expect(deleteButton).toBeInTheDocument()
    fireEvent.click(deleteButton!)

    expect(await screen.findByText('Aucun objet lié. Vous pouvez supprimer l’utilisateur.')).toBeInTheDocument()
    expect(dependenciesMock).toHaveBeenCalledWith(262)
  })
})
