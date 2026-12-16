import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { Facturation } from './Facturation'

const {
  cardsMock,
  addCardMock,
  updateCardMock,
  setCardActiveMock,
  setDefaultCardMock,
  paymentOptionsMock,
  overlapsMock,
  getSocMock,
  projectsMock,
  crasMock,
} = vi.hoisted(() => ({
  cardsMock: vi.fn(),
  addCardMock: vi.fn(),
  updateCardMock: vi.fn(),
  setCardActiveMock: vi.fn(),
  setDefaultCardMock: vi.fn(),
  paymentOptionsMock: vi.fn(),
  overlapsMock: vi.fn(),
  getSocMock: vi.fn(),
  projectsMock: vi.fn(),
  crasMock: vi.fn(),
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: () => ({
    user: {
      id: 1,
      username: 'resp',
      firstName: 'Resp',
      lastName: 'User',
      role: 'RESPONSIBLE_SOC',
      socId: 10,
      pageSize: 5,
    },
  }),
}))

vi.mock('../api/socs', () => ({
  socsApi: { findAll: vi.fn().mockResolvedValue([]), getById: getSocMock },
}))

vi.mock('../api/projects', () => ({
  projectsApi: { findAll: projectsMock },
}))

vi.mock('../api/cras', () => ({
  crasApi: { findByMonth: crasMock, exportCsv: vi.fn(), exportPdf: vi.fn() },
}))

vi.mock('../api/subscriptionBilling', () => ({
  subscriptionBillingApi: {
    paymentOptions: paymentOptionsMock,
    cards: cardsMock,
    addCard: addCardMock,
    updateCard: updateCardMock,
    setCardActive: setCardActiveMock,
    setDefaultCard: setDefaultCardMock,
    overlaps: overlapsMock,
    resolveOverlaps: vi.fn(),
    pay: vi.fn(),
    stripeCheckout: vi.fn(),
    invoiceUrl: vi.fn(),
    deleteSimulatedPayments: vi.fn(),
    setRealPaymentEnabled: vi.fn(),
    setAutoRenew: vi.fn(),
    setTestInterval: vi.fn(),
    simulateRenewal: vi.fn(),
    setTestPanelEnabled: vi.fn(),
  },
}))

vi.mock('../components/dialog', () => ({
  dialog: {
    confirm: vi.fn().mockResolvedValue(true),
    success: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  },
}))

const cards = [
  {
    id: 1,
    holder: 'Resp User',
    brand: 'VISA',
    last4: '4242',
    expiryMonth: 12,
    expiryYear: 2030,
    active: true,
    defaultCard: true,
    updatedAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 2,
    holder: 'Autre Porteur',
    brand: 'MASTERCARD',
    last4: '4444',
    expiryMonth: 6,
    expiryYear: 2031,
    active: false,
    defaultCard: false,
    updatedAt: '2026-12-02T10:00:00Z',
  },
]

afterEach(() => {
  vi.clearAllMocks()
})

function setupMocks() {
  getSocMock.mockResolvedValue({
    soc: { id: 10, name: 'SOC', currency: 'EUR', vatRate: 20 },
    subscriptions: [],
    payments: [],
  })
  paymentOptionsMock.mockResolvedValue({
    cardEnabled: true,
    paypalEnabled: true,
    billingEnabled: true,
    realPaymentEnabled: false,
    currency: 'EUR',
    testPanelEnabled: false,
    stripeTestInterval: null,
  })
  cardsMock.mockResolvedValue(cards)
  overlapsMock.mockResolvedValue({ hasOverlaps: false, groups: [] })
  projectsMock.mockResolvedValue([])
  crasMock.mockResolvedValue([])
  addCardMock.mockResolvedValue(cards[0])
  updateCardMock.mockResolvedValue(cards[0])
  setCardActiveMock.mockResolvedValue(cards[1])
  setDefaultCardMock.mockResolvedValue(cards[1])
}

async function renderCards() {
  render(<Facturation />)
  await waitFor(() => expect(document.getElementById('Facturation.carte.1')).not.toBeNull())
}

describe('Facturation — cartes bancaires de la société', () => {
  it('affiche la liste avec Modifier et Désactiver/Activer, le bouton + et le formulaire masqué', async () => {
    setupMocks()
    await renderCards()

    expect(document.getElementById('Facturation.carte.1.edit')).not.toBeNull()
    expect(document.getElementById('Facturation.carte.1.toggle')).not.toBeNull()
    expect(document.getElementById('Facturation.carte.2.toggle')).not.toBeNull()
    expect(document.getElementById('Facturation.carte.ajouter')).toHaveAttribute('title', 'Facturation.cartes.ajouter')
    expect(document.getElementById('Facturation.carte.form')).toBeNull()
  })

  it('affiche le formulaire au clic sur + et enregistre une nouvelle carte', async () => {
    setupMocks()
    await renderCards()

    fireEvent.click(document.getElementById('Facturation.carte.ajouter') as HTMLElement)
    expect(document.getElementById('Facturation.carte.form')).not.toBeNull()
    fireEvent.change(document.getElementById('Facturation.carte.titulaire.input') as HTMLInputElement, {
      target: { value: 'Nouveau Porteur' },
    })
    fireEvent.change(document.getElementById('Facturation.carte.numero.input') as HTMLInputElement, {
      target: { value: '4242 4242 4242 4242' },
    })
    fireEvent.change(document.getElementById('Facturation.carte.expiration.input') as HTMLInputElement, {
      target: { value: '12/2035' },
    })
    fireEvent.change(document.getElementById('Facturation.carte.cvc.input') as HTMLInputElement, {
      target: { value: '123' },
    })
    fireEvent.submit(document.getElementById('Facturation.carte.form') as HTMLFormElement)

    await waitFor(() => expect(addCardMock).toHaveBeenCalledWith(10, expect.objectContaining({
      holder: 'Nouveau Porteur',
      number: '4242 4242 4242 4242',
      expiryMonth: 12,
      expiryYear: 2035,
      cvc: '123',
    })))
    await waitFor(() => expect(document.getElementById('Facturation.carte.form')).toBeNull())
  })

  it('affiche le formulaire prérempli au clic sur Modifier', async () => {
    setupMocks()
    await renderCards()

    fireEvent.click(document.getElementById('Facturation.carte.1.edit') as HTMLElement)

    expect(document.getElementById('Facturation.carte.form')).not.toBeNull()
    expect((document.getElementById('Facturation.carte.titulaire.input') as HTMLInputElement).value).toBe('Resp User')
    expect((document.getElementById('Facturation.carte.expiration.input') as HTMLInputElement).value).toBe('12/2030')
    expect((document.getElementById('Facturation.carte.numero.input') as HTMLInputElement).value).toBe('')
    expect(document.getElementById('Facturation.carte.form.titre')).toHaveTextContent('Facturation.cartes.modifier')
  })

  it('bascule le bouton + en Annuler et referme le formulaire', async () => {
    setupMocks()
    await renderCards()

    const addButton = document.getElementById('Facturation.carte.ajouter') as HTMLElement
    fireEvent.click(addButton)
    expect(document.getElementById('Facturation.carte.form')).not.toBeNull()
    expect(addButton).toHaveAttribute('title', 'Annuler')

    fireEvent.click(addButton)
    expect(document.getElementById('Facturation.carte.form')).toBeNull()
    expect(addButton).toHaveAttribute('title', 'Facturation.cartes.ajouter')
  })

  it('bascule le bouton Modifier en Annuler et referme le formulaire', async () => {
    setupMocks()
    await renderCards()

    const editButton = document.getElementById('Facturation.carte.1.edit') as HTMLElement
    fireEvent.click(editButton)
    expect(document.getElementById('Facturation.carte.form')).not.toBeNull()
    expect(editButton).toHaveAttribute('title', 'Annuler')

    fireEvent.click(editButton)
    expect(document.getElementById('Facturation.carte.form')).toBeNull()
    expect(editButton).toHaveAttribute('title', 'Modifier')
  })

  it('active ou désactive une carte depuis la liste', async () => {
    setupMocks()
    await renderCards()

    fireEvent.click(document.getElementById('Facturation.carte.2.toggle') as HTMLElement)

    await waitFor(() => expect(setCardActiveMock).toHaveBeenCalledWith(10, 2, true))
  })
})
