import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Billing } from './Billing'
import { formatDate, formatMoney } from '../lib/format'
import type { ActivityDto, BillingDocumentDto } from '../api/types'

const { createMock, listMock, activitiesMock, projectsMock, duplicateMock, clientsMock, sendPreviewMock, sendMock, getByIdMock, updateMock, cancelMock, promptMock } = vi.hoisted(() => ({
  createMock: vi.fn(),
  listMock: vi.fn().mockResolvedValue([]),
  activitiesMock: vi.fn().mockResolvedValue([]),
  projectsMock: vi.fn().mockResolvedValue([]),
  duplicateMock: vi.fn(),
  clientsMock: vi.fn().mockResolvedValue([]),
  sendPreviewMock: vi.fn(),
  sendMock: vi.fn(),
  getByIdMock: vi.fn(),
  updateMock: vi.fn(),
  cancelMock: vi.fn(),
  promptMock: vi.fn(),
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 1,
      username: 'resp',
      email: 'resp@soc.fr',
      firstName: 'Resp',
      lastName: 'Soc',
      phone: null,
      role: 'RESPONSIBLE_SOC',
      active: true,
      socId: 10,
      socName: 'Soc Test',
    },
  }),
}))

vi.mock('../soc/SocContext', () => ({
  useSoc: () => ({
    selectedSocId: 10,
    selectedSoc: { id: 10, name: 'Soc Test', vatRate: 5.5 },
    socs: [],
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

vi.mock('../i18n', () => ({
  useI18n: () => ({
    language: 'fr',
    t: (key: string) => key,
    preference: null,
    languages: ['fr'],
    setLanguage: vi.fn(),
    refresh: vi.fn(),
  }),
}))

vi.mock('../api/billing', () => ({
  billingApi: {
    list: listMock,
    generateMonths: vi.fn().mockResolvedValue([]),
    sendHistory: vi.fn().mockResolvedValue([]),
    create: createMock,
    update: updateMock,
    duplicate: duplicateMock,
    getById: getByIdMock,
    pdfUrl: vi.fn().mockResolvedValue('blob:preview'),
    sendPreview: sendPreviewMock,
    send: sendMock,
    cancel: cancelMock,
  },
}))

vi.mock('../api/activities', () => ({
  activitiesApi: { findAll: activitiesMock },
}))

vi.mock('../api/projects', () => ({
  projectsApi: { findAll: projectsMock },
}))

vi.mock('../api/clients', () => ({
  clientsApi: { findAll: clientsMock },
}))

vi.mock('../components/dialog', () => ({
  dialog: {
    confirm: vi.fn().mockResolvedValue(true),
    success: vi.fn(),
    error: vi.fn(),
    info: vi.fn(),
    prompt: promptMock,
  },
}))

afterEach(() => {
  vi.clearAllMocks()
  listMock.mockResolvedValue([])
  activitiesMock.mockResolvedValue([])
  projectsMock.mockResolvedValue([])
  clientsMock.mockResolvedValue([])
})

const quote: BillingDocumentDto = {
  id: 1,
  socId: 10,
  projectId: null,
  projectName: 'Mission Test',
  clientId: null,
  clientName: 'Client Test',
  clientAddress: null,
  clientPhone: null,
  clientEmail: null,
  location: null,
  activityId: null,
  activityName: null,
  missionLabel: null,
  consultantId: null,
  consultantName: null,
  parentQuoteId: null,
  parentQuoteNumber: null,
  type: 'QUOTE',
  number: '2026-02-01-001',
  issueDate: '2026-02-01',
  status: 'DRAFT',
  vatRate: 20,
  discount: 0,
  discountType: 'PERCENT',
  totalHt: 100,
  totalTtc: 120,
  notes: null,
  sentToClientAt: null,
  sendCount: 0,
  validated: false,
  frozen: false,
  generatedInvoiceId: null,
  generatedInvoiceNumber: null,
  duplicatedFromId: null,
  duplicatedFromNumber: null,
  duplicatedToId: null,
  duplicatedToNumber: null,
  rejectionComment: null,
  rejectedAt: null,
  history: [],
  lines: [{ id: 1, description: 'Prestation', quantity: 1, unitPrice: 100, amount: 100 }],
}

describe('Billing — annulation par le prestataire', () => {
  it('exige un motif, annule la facture puis masque les actions interdites', async () => {
    const invoice: BillingDocumentDto = {
      ...quote,
      id: 2,
      type: 'INVOICE',
      number: 'F-2026-001',
      status: 'SENT',
      frozen: true,
      sentToClientAt: '2026-12-07T10:00:00Z',
      rejectionComment: null,
    }
    const cancelled: BillingDocumentDto = {
      ...invoice,
      status: 'CANCELLED',
      frozen: true,
      rejectionComment: 'Prestation non réalisée',
    }
    listMock.mockResolvedValue([invoice])
    promptMock.mockResolvedValue('Prestation non réalisée')
    cancelMock.mockResolvedValue(cancelled)

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('table.row.2')).not.toBeNull())
    fireEvent.click(document.getElementById('table.row.2') as HTMLElement)
    fireEvent.click(document.getElementById('Billing.view.cancelInvoice') as HTMLElement)

    await waitFor(() => expect(cancelMock).toHaveBeenCalledWith(2, 'Prestation non réalisée'))
    expect(document.getElementById('Billing.view.rejection.comment')).toHaveTextContent('Prestation non réalisée')
    expect(document.getElementById('Billing.view.send')).toBeNull()
    expect(document.getElementById('Billing.view.addLine')).toBeNull()
    expect(document.getElementById('Billing.view.line.0.remove')).toBeNull()
    expect(document.getElementById('Billing.view.cancelInvoice')).toBeNull()
  })
})

describe('Billing — liens facture', () => {
  it('ne propose pas Avoir sur une facture non annulée', async () => {
    const invoice: BillingDocumentDto = {
      ...quote, id: 2, type: 'INVOICE', number: 'F-2026-001', status: 'SENT', frozen: true,
    }
    listMock.mockResolvedValue([invoice])

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('table.row.2')).not.toBeNull())
    fireEvent.click(document.getElementById('table.row.2') as HTMLElement)
    expect(document.getElementById('Billing.view.duplicate')).toBeNull()
    expect(document.getElementById('Billing.view.openQuote')).toBeNull()
    expect(document.getElementById('Billing.view.payment')).toBeNull()
    expect(document.getElementById('Billing.view.cancelInvoice')).toBeNull()
  })

  it('propose Encaisser sur un avoir envoyé', async () => {
    const creditNote: BillingDocumentDto = {
      ...quote,
      id: 5,
      type: 'INVOICE',
      number: 'F-2026-001-AVOIR',
      status: 'CREDIT_NOTE',
      frozen: true,
      sentToClientAt: '2026-12-07T10:00:00Z',
      paidAmount: 0,
      totalTtc: -120,
    }
    listMock.mockResolvedValue([creditNote])

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('table.row.5')).not.toBeNull())
    fireEvent.click(document.getElementById('table.row.5') as HTMLElement)
    expect(document.getElementById('Billing.view.payment')).not.toBeNull()
    expect(document.getElementById('Billing.view.payment')).not.toBeDisabled()
    expect(document.getElementById('Billing.view.cancelInvoice')).toBeNull()
  })

  it('désactive Encaisser quand la facture est payée totalement', async () => {
    const paidInvoice: BillingDocumentDto = {
      ...quote,
      id: 6,
      type: 'INVOICE',
      number: 'F-2026-003',
      status: 'PAID',
      frozen: true,
      sentToClientAt: '2026-12-07T10:00:00Z',
      paidAmount: 120,
    }
    listMock.mockResolvedValue([paidInvoice])

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('table.row.6')).not.toBeNull())
    fireEvent.click(document.getElementById('table.row.6') as HTMLElement)
    expect(document.getElementById('Billing.view.payment')).not.toBeNull()
    expect(document.getElementById('Billing.view.payment')).toBeDisabled()
  })

  it('propose Encaisser et Annuler seulement après envoi de la facture', async () => {
    const sentInvoice: BillingDocumentDto = {
      ...quote,
      id: 4,
      type: 'INVOICE',
      number: 'F-2026-002',
      status: 'SENT',
      frozen: true,
      sentToClientAt: '2026-12-07T10:00:00Z',
    }
    listMock.mockResolvedValue([sentInvoice])

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('table.row.4')).not.toBeNull())
    fireEvent.click(document.getElementById('table.row.4') as HTMLElement)
    expect(document.getElementById('Billing.view.payment')).not.toBeNull()
    expect(document.getElementById('Billing.view.cancelInvoice')).not.toBeNull()
  })

  it('crée un avoir lié à une facture annulée et affiche le lien', async () => {
    const cancelled: BillingDocumentDto = {
      ...quote,
      id: 2,
      type: 'INVOICE',
      number: 'F-2026-001',
      status: 'CANCELLED',
      frozen: true,
      rejectionComment: 'Erreur de facturation',
    }
    const creditNote: BillingDocumentDto = {
      ...quote,
      id: 3,
      type: 'INVOICE',
      number: 'F-2026-001-AVOIR',
      status: 'CREDIT_NOTE',
      frozen: false,
      duplicatedFromId: 2,
      duplicatedFromNumber: 'F-2026-001',
      totalHt: -100,
      totalTtc: -120,
    }
    listMock.mockResolvedValue([cancelled])
    duplicateMock.mockResolvedValue(creditNote)

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('table.row.2')).not.toBeNull())
    fireEvent.click(document.getElementById('table.row.2') as HTMLElement)
    fireEvent.click(document.getElementById('Billing.view.duplicate') as HTMLElement)

    await waitFor(() => expect(duplicateMock).toHaveBeenCalledWith(2))
    await waitFor(() => expect(document.getElementById('Billing.view.openMother')).toHaveTextContent('Voir la facture annulée'))
    expect(document.getElementById('Billing.view.save')).not.toBeNull()
    expect(document.getElementById('Billing.view.addLine')).not.toBeNull()
    expect(document.getElementById('Billing.view.line.0.remove')).not.toBeNull()
    expect(document.getElementById('Billing.view.send')).not.toBeDisabled()
  })
})

describe('Billing — ordre de la liste', () => {
  it('trie les devis et factures par date de modification décroissante', async () => {
    listMock.mockResolvedValue([
      { ...quote, id: 1, number: 'ANCIEN', updatedAt: '2026-12-01T10:00:00Z' },
      { ...quote, id: 2, number: 'RECENT', updatedAt: '2026-12-07T10:00:00Z' },
    ])

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('table.row.2')).not.toBeNull())
    const rows = document.querySelectorAll('tbody tr')
    expect(rows[0].id).toBe('table.row.2')
    expect(rows[1].id).toBe('table.row.1')
  })
})

describe('Billing — suppression des documents figés', () => {
  it('masque la suppression d’un devis envoyé ou validé', async () => {
    const sent: BillingDocumentDto = { ...quote, id: 2, status: 'SENT', frozen: true }
    const validated: BillingDocumentDto = {
      ...quote, id: 3, status: 'VALIDATED', validated: true, frozen: true,
    }
    listMock.mockResolvedValue([sent, validated])

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('table.row.2')).not.toBeNull())
    expect(document.getElementById('Billing.row.2.delete')).toBeNull()
    expect(document.getElementById('Billing.row.3.delete')).toBeNull()

    fireEvent.click(document.getElementById('table.row.2') as HTMLElement)
    expect(document.getElementById('Billing.view.delete')).toBeNull()
    expect(document.getElementById('Billing.view.save')).toBeNull()
    fireEvent.click(document.getElementById('Billing.view.cancel') as HTMLElement)

    fireEvent.click(document.getElementById('table.row.3') as HTMLElement)
    expect(document.getElementById('Billing.view.delete')).toBeNull()
    expect(document.getElementById('Billing.view.save')).toBeNull()
  })
})

describe('Billing — TVA par défaut', () => {
  it('pré-remplit la TVA du nouveau devis avec la valeur de la société', async () => {
    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.new')).not.toBeNull())
    fireEvent.click(document.getElementById('Billing.new') as HTMLElement)

    const vat = document.getElementById('Billing.form.vat') as HTMLInputElement
    expect(vat).not.toBeNull()
    expect(vat.value).toBe('5.5')
  })

  it('initialise la quantité à 1 et le prix à 0 à la création et pour une nouvelle ligne', async () => {
    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.new')).not.toBeNull())
    fireEvent.click(document.getElementById('Billing.new') as HTMLElement)
    expect((document.getElementById('Billing.form.line.0.qty') as HTMLInputElement).value).toBe('1')
    expect((document.getElementById('Billing.form.line.0.price') as HTMLInputElement).value).toBe('0')

    fireEvent.click(document.getElementById('Billing.form.addLine') as HTMLElement)
    await waitFor(() => expect(document.getElementById('Billing.form.line.1.qty')).not.toBeNull())
    expect((document.getElementById('Billing.form.line.1.qty') as HTMLInputElement).value).toBe('1')
    expect((document.getElementById('Billing.form.line.1.price') as HTMLInputElement).value).toBe('0')
  })

  it('ajoute une ligne sans fermer la popup du nouveau devis', async () => {
    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.new')).not.toBeNull())
    fireEvent.click(document.getElementById('Billing.new') as HTMLElement)
    fireEvent.change(document.getElementById('Billing.form.line.0.desc') as HTMLTextAreaElement, {
      target: { value: 'Prestation existante' },
    })

    fireEvent.click(document.getElementById('Billing.form.addLine') as HTMLElement)

    expect(document.getElementById('Billing.form.line.1.desc')).not.toBeNull()
    expect(createMock).not.toHaveBeenCalled()
  })

  it('calcule le total avec une remise en pourcentage', async () => {
    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.new')).not.toBeNull())
    fireEvent.click(document.getElementById('Billing.new') as HTMLElement)
    fireEvent.change(document.getElementById('Billing.form.line.0.desc') as HTMLTextAreaElement, {
      target: { value: 'Prestation' },
    })
    fireEvent.change(document.getElementById('Billing.form.line.0.qty') as HTMLInputElement, {
      target: { value: '1' },
    })
    fireEvent.change(document.getElementById('Billing.form.line.0.price') as HTMLInputElement, {
      target: { value: '100' },
    })
    fireEvent.change(document.getElementById('Billing.form.discount') as HTMLInputElement, {
      target: { value: '10' },
    })

    expect(document.getElementById('Billing.form.totalHt')).toHaveTextContent('90,00')
    expect(document.getElementById('Billing.form.totalTtc')).toHaveTextContent('94,95')
  })

  it('exige un prix unitaire strictement positif', async () => {
    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.new')).not.toBeNull())
    fireEvent.click(document.getElementById('Billing.new') as HTMLElement)
    fireEvent.change(document.getElementById('Billing.form.line.0.desc') as HTMLTextAreaElement, {
      target: { value: 'Prestation' },
    })
    fireEvent.submit(document.getElementById('Billing.form') as HTMLFormElement)

    expect(
      await screen.findByText(
        'La quantité ne peut pas être négative et le prix unitaire doit être supérieur à 0.',
      ),
    ).toBeInTheDocument()
    expect(createMock).not.toHaveBeenCalled()

    fireEvent.change(document.getElementById('Billing.form.line.0.price') as HTMLInputElement, {
      target: { value: '100' },
    })
    fireEvent.submit(document.getElementById('Billing.form') as HTMLFormElement)

    await waitFor(() => expect(createMock).toHaveBeenCalled())
    expect(createMock).toHaveBeenCalledWith(expect.objectContaining({
      type: 'QUOTE',
      parentQuoteId: null,
    }))
  })

  it('affiche le X du prix uniquement si le prix n’est pas strictement positif', async () => {
    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.new')).not.toBeNull())
    fireEvent.click(document.getElementById('Billing.new') as HTMLElement)

    // Qté par défaut 1 et prix 0 : la quantité est valide (>= 0), le prix est invalide (> 0).
    expect(document.getElementById('Billing.form.col.qty.invalid')).toBeNull()
    expect(document.getElementById('Billing.form.col.price.invalid')).not.toBeNull()

    fireEvent.change(document.getElementById('Billing.form.line.0.qty') as HTMLInputElement, {
      target: { value: '0' },
    })
    expect(document.getElementById('Billing.form.col.qty.invalid')).toBeNull()

    fireEvent.change(document.getElementById('Billing.form.line.0.price') as HTMLInputElement, {
      target: { value: '10' },
    })
    expect(document.getElementById('Billing.form.col.price.invalid')).toBeNull()

    fireEvent.change(document.getElementById('Billing.form.line.0.price') as HTMLInputElement, {
      target: { value: '0' },
    })
    expect(document.getElementById('Billing.form.col.price.invalid')).not.toBeNull()

    fireEvent.change(document.getElementById('Billing.form.line.0.qty') as HTMLInputElement, {
      target: { value: '' },
    })
    fireEvent.change(document.getElementById('Billing.form.line.0.price') as HTMLInputElement, {
      target: { value: '' },
    })
    expect(document.getElementById('Billing.form.col.qty.invalid')).toBeNull()
    expect(document.getElementById('Billing.form.col.price.invalid')).toBeNull()
  })

  it('interdit les signes « + » et « - » dans la quantité et le prix', async () => {
    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.new')).not.toBeNull())
    fireEvent.click(document.getElementById('Billing.new') as HTMLElement)

    const qty = document.getElementById('Billing.form.line.0.qty') as HTMLInputElement
    fireEvent.change(qty, { target: { value: '1' } })
    fireEvent.keyDown(qty, { key: '-' })
    expect(qty.value).toBe('1')
    fireEvent.change(qty, { target: { value: '-5' } })
    expect(qty.value).toBe('5')

    const price = document.getElementById('Billing.form.line.0.price') as HTMLInputElement
    fireEvent.change(price, { target: { value: '10' } })
    fireEvent.keyDown(price, { key: '+' })
    expect(price.value).toBe('10')
    fireEvent.change(price, { target: { value: '+20' } })
    expect(price.value).toBe('20')
  })

  it('ne laisse pas le X après un « - » refusé sur une valeur déjà valide', async () => {
    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.new')).not.toBeNull())
    fireEvent.click(document.getElementById('Billing.new') as HTMLElement)

    const qty = document.getElementById('Billing.form.line.0.qty') as HTMLInputElement
    fireEvent.change(qty, { target: { value: '1' } })
    fireEvent.keyDown(qty, { key: '-' })

    expect(qty.value).toBe('1')
    expect(document.getElementById('Billing.form.col.qty.invalid')).toBeNull()
  })

  it('affiche le X des lignes si le prix n’est pas strictement positif', async () => {
    listMock.mockResolvedValue([quote])

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('table.row.1')).not.toBeNull())
    fireEvent.click(document.getElementById('table.row.1') as HTMLElement)

    expect(document.getElementById('Billing.view.col.qty.invalid')).toBeNull()
    expect(document.getElementById('Billing.view.col.price.invalid')).toBeNull()

    fireEvent.change(document.getElementById('Billing.view.line.0.price') as HTMLInputElement, {
      target: { value: '0' },
    })
    expect(document.getElementById('Billing.view.col.price.invalid')).not.toBeNull()

    fireEvent.change(document.getElementById('Billing.view.line.0.price') as HTMLInputElement, {
      target: { value: '10' },
    })
    expect(document.getElementById('Billing.view.col.price.invalid')).toBeNull()
  })

  it('utilise le composant PositifInput pour la TVA et la remise', async () => {
    listMock.mockResolvedValue([quote])

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.new')).not.toBeNull())
    fireEvent.click(document.getElementById('Billing.new') as HTMLElement)
    expect(document.getElementById('Billing.form.vat')).toHaveAttribute('data-input', 'positif')
    expect(document.getElementById('Billing.form.discount')).toHaveAttribute('data-input', 'positif')
    expect(document.getElementById('Billing.form.line.0.qty')).toHaveAttribute('data-input', 'positif')
    expect(document.getElementById('Billing.form.line.0.qty')).not.toHaveAttribute('data-strict')
    expect(document.getElementById('Billing.form.line.0.price')).toHaveAttribute('data-input', 'strict-positif')

    fireEvent.click(document.getElementById('Billing.form.cancel') as HTMLElement)
    await waitFor(() => expect(document.getElementById('table.row.1')).not.toBeNull())
    fireEvent.click(document.getElementById('table.row.1') as HTMLElement)
    expect(document.getElementById('Billing.view.vat')).toHaveAttribute('data-input', 'positif')
    expect(document.getElementById('Billing.view.discount')).toHaveAttribute('data-input', 'positif')
    expect(document.getElementById('Billing.view.line.0.qty')).toHaveAttribute('data-input', 'positif')
    expect(document.getElementById('Billing.view.line.0.price')).toHaveAttribute('data-input', 'strict-positif')
  })

  it('formate les montants de la liste selon la locale', async () => {
    listMock.mockResolvedValue([{ ...quote, totalHt: 1234.5, totalTtc: 1481.4 }])

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.row.1.ht')).not.toBeNull())
    expect(document.getElementById('Billing.row.1.ht')?.textContent).toBe(formatMoney(1234.5))
    expect(document.getElementById('Billing.row.1.ttc')?.textContent).toBe(formatMoney(1481.4))
  })

  it('n’affiche qu’une seule liste Mission (l’activité) dans le nouveau devis', async () => {
    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.new')).not.toBeNull())
    fireEvent.click(document.getElementById('Billing.new') as HTMLElement)

    expect(document.getElementById('Billing.form.project')).toBeNull()
    expect(document.getElementById('Billing.form.activity')).not.toBeNull()
  })

  it('ne propose que les activités de type MISSION des projets de clients de la société', async () => {
    clientsMock.mockResolvedValue([
      { id: 7, name: 'Client Societe', active: true, lastNoteDate: null, noteHistory: [] },
      { id: 8, name: 'Client Autre', active: true, lastNoteDate: null, noteHistory: [] },
    ] as never)
    projectsMock.mockResolvedValue([
      { id: 50, name: 'Projet Alpha', active: true, client: { id: 7, name: 'Client Societe' } },
      { id: 51, name: 'Projet Autre', active: true, client: { id: 99, name: 'Client Hors Societe' } },
    ] as never)
    activitiesMock.mockResolvedValue([
      {
        id: 30, name: 'Mission Alpha', description: null, price: 100, currency: 'EUR',
        startDate: null, endDate: null, type: { id: 1, code: 'MISSION', labelFr: 'Mission' },
        project: { id: 50, name: 'Projet Alpha', clientId: 7, clientName: 'Client Societe' },
        consultant: null, soc: null, active: true, regie: true, indispo: false,
        weekendAllowed: false, holidayAllowed: false,
      },
      {
        id: 32, name: 'Mission Autre Societe', description: null, price: 100, currency: 'EUR',
        startDate: null, endDate: null, type: { id: 1, code: 'MISSION', labelFr: 'Mission' },
        project: { id: 51, name: 'Projet Autre', clientId: 99, clientName: 'Client Hors Societe' },
        consultant: null, soc: null, active: true, regie: true, indispo: false,
        weekendAllowed: false, holidayAllowed: false,
      },
      {
        id: 31, name: 'Congé payé', description: null, price: 0, currency: 'EUR',
        startDate: null, endDate: null, type: { id: 2, code: 'CONGE_PAYE', labelFr: 'Congé' },
        project: null, consultant: null, soc: null, active: true, regie: true, indispo: true,
        weekendAllowed: false, holidayAllowed: false,
      },
    ] as ActivityDto[])

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.new')).not.toBeNull())
    fireEvent.click(document.getElementById('Billing.new') as HTMLElement)
    await waitFor(() => {
      const select = document.getElementById('Billing.form.activity') as HTMLSelectElement | null
      expect(select?.options.length).toBe(2)
    })
    const select = document.getElementById('Billing.form.activity') as HTMLSelectElement
    const labels = Array.from(select.options).map((option) => option.textContent)
    expect(labels).toContain('Mission Alpha')
    expect(labels).not.toContain('Mission Autre Societe')
    expect(labels).not.toContain('Congé payé')
  })

  it('affiche le bouton Générer la facture quand le devis est validé par le client', async () => {
    listMock.mockResolvedValue([{ ...quote, status: 'VALIDATED', validated: true, frozen: true }])

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('table.row.1')).not.toBeNull())
    fireEvent.click(document.getElementById('table.row.1') as HTMLElement)

    expect(document.getElementById('Billing.view.convert')).not.toBeNull()
    expect(document.getElementById('Billing.view.validate')).toBeNull()
  })

  it('ouvre la facture générée après « Continuer »', async () => {
    const validatedQuote = {
      ...quote,
      activityId: 30,
      status: 'VALIDATED' as const,
      validated: true,
      frozen: true,
      generatedInvoiceId: null,
    }
    listMock.mockResolvedValue([validatedQuote])
    createMock.mockResolvedValue({
      ...quote,
      id: 2,
      type: 'INVOICE',
      number: 'INV-1',
      validated: false,
      frozen: false,
      generatedInvoiceId: null,
      parentQuoteId: 1,
      parentQuoteNumber: quote.number,
    })

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('table.row.1')).not.toBeNull())
    fireEvent.click(document.getElementById('table.row.1') as HTMLElement)
    expect(document.getElementById('Billing.view.convert')).toHaveTextContent('Créer une facture')
    fireEvent.click(document.getElementById('Billing.view.convert') as HTMLElement)

    await waitFor(() => expect(createMock).toHaveBeenCalledWith(expect.objectContaining({
      type: 'INVOICE',
      parentQuoteId: 1,
      activityId: 30,
    })))
    await waitFor(() => expect(document.getElementById('Billing.result.message')).not.toBeNull())
    fireEvent.click(document.getElementById('Billing.result.confirm') as HTMLElement)

    await waitFor(() => expect(document.getElementById('Billing.result.message')).toBeNull())
    expect(await screen.findByText(/Facture - INV-1/)).toBeInTheDocument()
    expect(document.getElementById('Billing.view.convert')).toBeNull()
    expect(document.getElementById('Billing.view.openQuote')).toHaveTextContent('Voir le devis parent')
  })

  it('passe le statut à Envoyé après l’envoi par email', async () => {
    listMock.mockResolvedValue([quote])
    sendPreviewMock.mockResolvedValue({
      recipient: 'client@test.fr',
      subject: 'Devis',
      body: 'Bonjour',
    })
    updateMock.mockResolvedValue(quote)
    sendMock.mockResolvedValue({
      ...quote,
      status: 'SENT',
      frozen: true,
      sendCount: 1,
      sentToClientAt: '2026-11-27T10:00:00Z',
    })

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('table.row.1')).not.toBeNull())
    fireEvent.click(document.getElementById('table.row.1') as HTMLElement)
    fireEvent.click(document.getElementById('Billing.view.send') as HTMLElement)

    await waitFor(() => expect(document.getElementById('Billing.send.confirm')).not.toBeNull())
    fireEvent.change(document.getElementById('Billing.send.subject') as HTMLInputElement, {
      target: { value: 'Objet personnalisé' },
    })
    const bodyEditor = document.getElementById('Billing.send.body.input') as HTMLDivElement
    bodyEditor.innerHTML = '<p>Message personnalisé</p>'
    fireEvent.input(bodyEditor)
    fireEvent.click(document.getElementById('Billing.send.confirm') as HTMLElement)

    await waitFor(() => expect(updateMock).toHaveBeenCalledWith(1, expect.objectContaining({
      discountType: 'PERCENT',
    })))
    await waitFor(() => expect(sendMock).toHaveBeenCalledWith(1, {
      subject: 'Objet personnalisé',
      body: '<p>Message personnalisé</p>',
    }))
    await waitFor(() => expect(document.getElementById('Billing.view.status')?.textContent).toBe('Envoyé'))
    expect((document.getElementById('Billing.view.send') as HTMLButtonElement).disabled).toBe(true)
  })

  it('duplique un document et ouvre la nouvelle facture avec le lien vers la facture mère', async () => {
    listMock.mockResolvedValue([quote])
    getByIdMock.mockResolvedValue({ ...quote, duplicatedToId: 2, duplicatedToNumber: 'COPY-1' })
    duplicateMock.mockResolvedValue({
      ...quote,
      id: 2,
      number: 'COPY-1',
      duplicatedFromId: 1,
      duplicatedFromNumber: quote.number,
    })

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('table.row.1')).not.toBeNull())
    fireEvent.click(document.getElementById('table.row.1') as HTMLElement)
    fireEvent.click(document.getElementById('Billing.view.duplicate') as HTMLElement)

    expect(await screen.findByText(/Devis - COPY-1/)).toBeInTheDocument()
    expect(document.getElementById('Billing.result.message')).toBeNull()

    fireEvent.click(document.getElementById('Billing.view.openMother') as HTMLElement)
    await waitFor(() => expect(getByIdMock).toHaveBeenCalledWith(1))
    await waitFor(() => expect(document.getElementById('Billing.view.openDuplicate')).not.toBeNull())
  })

  it('mission en saisie libre : client sélectionné, coordonnées affichées et enregistrées', async () => {
    clientsMock.mockResolvedValue([
      {
        id: 7, name: 'Client Libre', address: '1 rue Test', contactName: null,
        contactEmail: 'libre@test.fr', contactPhone: '0102030405', active: true,
      },
    ])

    render(<Billing />)
    await waitFor(() => expect(document.getElementById('Billing.new')).not.toBeNull())
    fireEvent.click(document.getElementById('Billing.new') as HTMLElement)

    fireEvent.click(document.getElementById('Billing.form.missionMode.free.input') as HTMLInputElement)
    fireEvent.change(document.getElementById('Billing.form.missionLabel') as HTMLTextAreaElement, {
      target: { value: 'Audit technique' },
    })
    await waitFor(() => expect(document.getElementById('Billing.form.client')).not.toBeNull())
    fireEvent.change(document.getElementById('Billing.form.client') as HTMLSelectElement, { target: { value: '7' } })

    await waitFor(() => expect(document.getElementById('Billing.form.clientInfo.name')?.textContent).toBe('Client Libre'))
    expect(document.getElementById('Billing.form.clientInfo.address')?.textContent).toBe('1 rue Test')
    expect(document.getElementById('Billing.form.clientInfo.phone')?.textContent).toBe('0102030405')
    expect(document.getElementById('Billing.form.clientInfo.email')?.textContent).toBe('libre@test.fr')

    fireEvent.change(document.getElementById('Billing.form.line.0.desc') as HTMLTextAreaElement, {
      target: { value: 'Prestation' },
    })
    fireEvent.change(document.getElementById('Billing.form.line.0.price') as HTMLInputElement, {
      target: { value: '100' },
    })
    fireEvent.submit(document.getElementById('Billing.form') as HTMLFormElement)

    await waitFor(() => expect(createMock).toHaveBeenCalled())
    expect(createMock).toHaveBeenCalledWith(expect.objectContaining({
      activityId: null,
      missionLabel: 'Audit technique',
      clientId: 7,
    }))
  })

  it('applique une remise en montant', async () => {
    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.new')).not.toBeNull())
    fireEvent.click(document.getElementById('Billing.new') as HTMLElement)
    fireEvent.change(document.getElementById('Billing.form.line.0.desc') as HTMLTextAreaElement, {
      target: { value: 'Prestation' },
    })
    fireEvent.change(document.getElementById('Billing.form.line.0.qty') as HTMLInputElement, {
      target: { value: '1' },
    })
    fireEvent.change(document.getElementById('Billing.form.line.0.price') as HTMLInputElement, {
      target: { value: '100' },
    })
    fireEvent.click(document.getElementById('Billing.form.discountType.amount') as HTMLElement)
    fireEvent.change(document.getElementById('Billing.form.discount') as HTMLInputElement, {
      target: { value: '10' },
    })

    expect(document.getElementById('Billing.form.totalHt')).toHaveTextContent('90,00')

    fireEvent.submit(document.getElementById('Billing.form') as HTMLFormElement)
    await waitFor(() => expect(createMock).toHaveBeenCalledWith(expect.objectContaining({
      discount: 10,
      discountType: 'AMOUNT',
    })))
  })

  it('affiche la date du document au format de la langue', async () => {
    listMock.mockResolvedValue([quote])

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.row.1.date')).not.toBeNull())
    expect(document.getElementById('Billing.row.1.date')).toHaveTextContent(formatDate(quote.issueDate))
  })

  it('affiche le statut coloré dans la liste', async () => {
    listMock.mockResolvedValue([
      { ...quote, id: 1, number: 'D-1', status: 'VALIDATED' },
      { ...quote, id: 2, number: 'F-1', type: 'INVOICE', status: 'PAID' },
      { ...quote, id: 3, number: 'D-2', status: 'REJECTED' },
    ])

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.row.1.status')).not.toBeNull())
    expect(document.getElementById('Billing.row.1.status')).toHaveTextContent('Validée')
    expect(document.getElementById('Billing.row.1.status')?.className).toContain('bg-green-100')
    expect(document.getElementById('Billing.row.2.status')).toHaveTextContent('Payée total')
    expect(document.getElementById('Billing.row.2.status')?.className).toContain('bg-green-600')
    expect(document.getElementById('Billing.row.3.status')).toHaveTextContent('Rejeté')
    expect(document.getElementById('Billing.row.3.status')?.className).toContain('bg-red-100')
  })

  it('affiche l’historique du workflow du document', async () => {
    listMock.mockResolvedValue([{
      ...quote,
      history: [
        { id: 1, event: 'CREATED', statusBefore: null, statusAfter: 'DRAFT', comment: null, actor: 'resp', createdAt: '2026-11-27T10:00:00Z' },
        { id: 2, event: 'SENT', statusBefore: 'DRAFT', statusAfter: 'SENT', comment: 'Envoyé à client@test.fr', actor: 'resp', createdAt: '2026-11-27T11:00:00Z' },
      ],
    }])

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('table.row.1')).not.toBeNull())
    fireEvent.click(document.getElementById('table.row.1') as HTMLElement)

    await waitFor(() => expect(document.getElementById('Billing.view.history')).not.toBeNull())
    expect(document.getElementById('Billing.view.history.count')).toHaveTextContent('2 événement(s)')
    expect(document.getElementById('Billing.view.history.1')).toHaveTextContent('Créé')
    expect(document.getElementById('Billing.view.history.2')).toHaveTextContent('Envoyé')
    expect(document.getElementById('Billing.view.history.2')).toHaveTextContent('client@test.fr')
  })
})

describe('Billing — ouverture depuis une notification', () => {
  afterEach(() => {
    window.history.replaceState({}, '', '/')
  })

  it('ouvre le document ciblé par documentId', async () => {
    window.history.replaceState({}, '', '/devis-factures?documentId=1')
    getByIdMock.mockResolvedValue(quote)

    render(<Billing />)

    await waitFor(() => expect(getByIdMock).toHaveBeenCalledWith(1))
    await waitFor(() => expect(document.getElementById('Billing.view.history')).not.toBeNull())
  })

  it('affiche un message si le document n’est plus accessible', async () => {
    window.history.replaceState({}, '', '/devis-factures?documentId=99')
    getByIdMock.mockRejectedValue(new Error('Document introuvable'))

    render(<Billing />)

    await waitFor(() => expect(document.getElementById('Billing.openDocumentError')).not.toBeNull())
    expect(document.getElementById('Billing.openDocumentError')).toHaveTextContent("Ce document n'est plus accessible.")
  })
})
