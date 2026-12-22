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
  selectedSocMock,
  expiredAccessGetMock,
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
  selectedSocMock: { value: 10 },
  expiredAccessGetMock: vi.fn().mockResolvedValue({ licenseExpired: false, mode: 'NORMAL', durationDays: 30, startDate: null, endDate: null }),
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

vi.mock('../soc/SocContext', () => ({
  useSoc: () => ({ selectedSocId: selectedSocMock.value, socs: [], selectSoc: vi.fn() }),
}))

vi.mock('../api/socs', () => ({
  socsApi: { findAll: vi.fn().mockResolvedValue([]), getById: getSocMock },
}))

vi.mock('../api/license', () => ({
  socExpiredAccessApi: { get: expiredAccessGetMock },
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
  selectedSocMock.value = 10
  expiredAccessGetMock.mockResolvedValue({ licenseExpired: false, mode: 'NORMAL', durationDays: 30, startDate: null, endDate: null })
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
    trialEnabled: true,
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

describe('Facturation — société sélectionnée', () => {
  it('charge les informations de la société sélectionnée pour un responsable multi-sociétés', async () => {
    selectedSocMock.value = 20
    setupMocks()
    getSocMock.mockResolvedValue({
      soc: { id: 20, name: 'Nouvelle SOC', currency: 'EUR', vatRate: 20 },
      subscriptions: [{ id: 2, plan: 'STANDARD', status: 'TRIAL', startDate: '2026-12-20', trialEndDate: '2027-01-19', monthlyPrice: 0 }],
      payments: [],
    })

    render(<Facturation />)

    await waitFor(() => expect(getSocMock).toHaveBeenCalledWith(20))
    expect(cardsMock).toHaveBeenCalledWith(20)
    expect(projectsMock).toHaveBeenCalledWith({ socId: 20 })
    await waitFor(() => expect(document.getElementById('Facturation.abonnement.essai')).not.toBeNull())
    expect(document.getElementById('Facturation.abonnement.essai')).toHaveTextContent("période d'essai de 30 jours")
    expect(document.getElementById('Facturation.abonnement.essai')).toHaveTextContent('19/01/2027')
  })

  it('n’affiche pas la période d’essai comme active pour un abonnement payé et la liste dans Histo Abonnements', async () => {
    setupMocks()
    getSocMock.mockResolvedValue({
      soc: { id: 10, name: 'SOC', currency: 'EUR', vatRate: 20 },
      subscriptions: [{
        id: 1,
        plan: 'STANDARD',
        status: 'ACTIVE',
        startDate: '2026-08-13',
        trialEndDate: '2026-09-13',
        subscriptionStartDate: '2026-09-13',
        endDate: '2026-12-13',
        monthlyPrice: 49,
      }],
      payments: [{
        id: 5,
        amount: 147,
        paymentDate: '2026-09-13',
        method: 'CARD',
        periodMonths: 3,
        simulated: false,
        subscriptionId: 1,
      }],
    })

    render(<Facturation />)

    await waitFor(() => expect(document.getElementById('Facturation.abonnement.resume.payant')).not.toBeNull())
    expect(document.getElementById('Facturation.abonnement.essai')).toBeNull()
    fireEvent.click(document.getElementById('Facturation.historique.button') as HTMLElement)
    await waitFor(() => expect(document.getElementById('Facturation.historique.liste')).not.toBeNull())
    expect(document.getElementById('Facturation.historique.liste')).toHaveTextContent("Période d'essai")
    expect(document.getElementById('Facturation.historique.liste')).toHaveTextContent('13/09/2026')
  })

describe('Facturation — résumé Abonnement', () => {
  it('affiche l’abonnement payant (montant, période, dates)', async () => {
    setupMocks()
    getSocMock.mockResolvedValue({
      soc: { id: 10, name: 'SOC', currency: 'EUR', vatRate: 20 },
      subscriptions: [{
        id: 1,
        plan: 'STANDARD',
        status: 'ACTIVE',
        startDate: '2026-08-13',
        subscriptionStartDate: '2026-09-13',
        endDate: '2026-12-13',
        monthlyPrice: 49,
      }],
      payments: [{
        id: 5,
        amount: 147,
        paymentDate: '2026-09-13',
        method: 'CARD',
        periodMonths: 3,
        simulated: false,
      }],
    })

    render(<Facturation />)

    await waitFor(() => expect(document.getElementById('Facturation.abonnement.resume.payant')).not.toBeNull())
    const line = document.getElementById('Facturation.abonnement.resume.payant')
    expect(line).toHaveTextContent('147,00 €')
    expect(line).toHaveTextContent('3 mois')
    expect(line).toHaveTextContent('13/09/2026')
    expect(line).toHaveTextContent('13/12/2026')
  })

  it('affiche la période d’expiration avec ses informations', async () => {
    setupMocks()
    expiredAccessGetMock.mockResolvedValue({
      licenseExpired: true,
      mode: 'READ_ONLY',
      durationDays: 10,
      startDate: '2026-12-01',
      endDate: '2026-12-11',
    })
    getSocMock.mockResolvedValue({
      soc: { id: 10, name: 'SOC', currency: 'EUR', vatRate: 20 },
      subscriptions: [{
        id: 1,
        plan: 'STANDARD',
        status: 'EXPIRED',
        startDate: '2026-08-13',
        trialEndDate: '2026-09-13',
        endDate: '2026-12-01',
        monthlyPrice: 0,
      }],
      payments: [],
    })

    render(<Facturation />)

    await waitFor(() => expect(document.getElementById('Facturation.abonnement.resume.expiration')).not.toBeNull())
    const line = document.getElementById('Facturation.abonnement.resume.expiration')
    expect(line).toHaveTextContent('10 jours')
    expect(line).toHaveTextContent('01/12/2026')
    expect(line).toHaveTextContent('11/12/2026')
  })

  it('affiche le cas gratuit total quand la période d’essai n’est pas comptée', async () => {
    setupMocks()
    paymentOptionsMock.mockResolvedValue({
      cardEnabled: true,
      paypalEnabled: true,
      billingEnabled: true,
      trialEnabled: false,
      realPaymentEnabled: false,
      currency: 'EUR',
      testPanelEnabled: false,
      stripeTestInterval: null,
    })
    getSocMock.mockResolvedValue({
      soc: { id: 10, name: 'SOC', currency: 'EUR', vatRate: 20 },
      subscriptions: [{
        id: 1,
        plan: 'STANDARD',
        status: 'TRIAL',
        startDate: '2026-08-13',
        trialEndDate: '2026-09-13',
        monthlyPrice: 0,
      }],
      payments: [],
    })

    render(<Facturation />)

    await waitFor(() => expect(document.getElementById('Facturation.abonnement.resume.gratuit.total')).not.toBeNull())
    expect(document.getElementById('Facturation.abonnement.resume.gratuit.total'))
      .toHaveTextContent('Accès gratuit (période d’essai non décomptée)'.replace('’', "'"))
  })

})

  it('rappelle toujours « Accès gratuit (période d’essai non décomptée) » si l’essai n’est pas compté', async () => {
    setupMocks()
    paymentOptionsMock.mockResolvedValue({
      cardEnabled: true,
      paypalEnabled: true,
      billingEnabled: true,
      trialEnabled: false,
      realPaymentEnabled: false,
      currency: 'EUR',
      testPanelEnabled: false,
      stripeTestInterval: null,
    })
    getSocMock.mockResolvedValue({
      soc: { id: 10, name: 'SOC', currency: 'EUR', vatRate: 20 },
      subscriptions: [{
        id: 1,
        plan: 'STANDARD',
        status: 'ACTIVE',
        startDate: '2026-08-13',
        subscriptionStartDate: '2026-09-13',
        endDate: '2026-12-13',
        monthlyPrice: 49,
      }],
      payments: [],
    })

    render(<Facturation />)

    await waitFor(() => expect(document.getElementById('Facturation.abonnement.resume.gratuit.total')).not.toBeNull())
    expect(document.getElementById('Facturation.abonnement.resume.gratuit.total'))
      .toHaveTextContent("Accès gratuit (période d'essai non décomptée)")
    expect(document.getElementById('Facturation.subscription.gratuit.total'))
      .toHaveTextContent("Accès gratuit (période d'essai non décomptée)")
  })
})
