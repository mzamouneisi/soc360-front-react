import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { PublicInvoice } from './PublicInvoice'
import type { PublicBillingDto } from '../api/types'

const { getMock, requestCodeMock, validateMock, rejectMock, payMock, pdfMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
  requestCodeMock: vi.fn(),
  validateMock: vi.fn(),
  rejectMock: vi.fn(),
  payMock: vi.fn(),
  pdfMock: vi.fn(),
}))

vi.mock('../api/billing', () => ({
  publicBillingApi: {
    get: getMock,
    requestCode: requestCodeMock,
    validate: validateMock,
    reject: rejectMock,
    pay: payMock,
    pdfUrl: pdfMock,
  },
}))

vi.mock('../components/dialog', () => ({
  dialog: {
    success: vi.fn(),
    error: vi.fn(),
    confirm: vi.fn().mockResolvedValue(true),
  },
}))

const invoice: PublicBillingDto = {
  number: 'F-2026-001',
  type: 'INVOICE',
  status: 'SENT',
  issueDate: '2026-11-27',
  clientName: 'Client Test',
  currency: 'EUR',
  vatRate: 20,
  discount: 0,
  discountType: 'PERCENT',
  totalHt: 100,
  totalTtc: 120,
  rejectionComment: null,
  publicTokenExpiresAt: '2026-12-10T23:59:59Z',
  validityDays: 0,
  lines: [{ id: 1, description: 'Prestation', quantity: 1, unitPrice: 100, amount: 100 }],
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/facture-publique/tok']}>
      <Routes>
        <Route path="/facture-publique/:token" element={<PublicInvoice />} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.clearAllMocks()
})

describe('PublicInvoice', () => {
  it('affiche la facture et sa date d’accessibilité', async () => {
    getMock.mockResolvedValue(invoice)

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).not.toBeNull())
    expect(getMock).toHaveBeenCalledWith('tok')
    expect(document.getElementById('PublicInvoice.status')).toHaveTextContent('Envoyé')
    expect(document.getElementById('PublicInvoice.accessUntil')).toHaveTextContent('10/12/2026')
  })

  it('affiche le titre complet d’un avoir et sa date d’accessibilité', async () => {
    getMock.mockResolvedValue({
      ...invoice,
      status: 'CREDIT_NOTE',
      title: 'Avoir - AV-1 - Client Test - Mission Test - Lyon / Facture Annulée F-2026-001',
      totalHt: -100,
      totalTtc: -120,
      lines: [{ id: 1, description: 'Prestation', quantity: 1, unitPrice: 100, amount: -100 }],
    })

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).not.toBeNull())
    expect(document.getElementById('PublicInvoice.documentTitle')).toHaveTextContent(
      'Avoir - AV-1 - Client Test - Mission Test - Lyon / Facture Annulée F-2026-001',
    )
    expect(document.getElementById('PublicInvoice.accessUntil')).toHaveTextContent('Avoir accessible')
    expect(document.getElementById('PublicInvoice.totalHt')).toHaveTextContent('100,00')
    expect(document.getElementById('PublicInvoice.totalTtc')).toHaveTextContent('120,00')
    expect(document.getElementById('PublicInvoice.line.0.amount')).toHaveTextContent('100,00')
  })

  it('propose uniquement Payer et Télécharger la facture (pas de Valider/Rejeter)', async () => {
    getMock.mockResolvedValue(invoice)

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).not.toBeNull())
    expect(document.getElementById('PublicInvoice.pay')).not.toBeNull()
    expect(document.getElementById('PublicInvoice.validate')).toBeNull()
    expect(document.getElementById('PublicInvoice.reject')).toBeNull()
    expect(document.getElementById('PublicInvoice.pdf')).toHaveTextContent('Télécharger la facture')
  })

  it('paie la facture', async () => {
    getMock.mockResolvedValue(invoice)
    payMock.mockResolvedValue({ ...invoice, status: 'PAID' })

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicInvoice.pay')).not.toBeNull())
    fireEvent.click(document.getElementById('PublicInvoice.pay') as HTMLElement)

    await waitFor(() => expect(payMock).toHaveBeenCalledWith('tok'))
    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).toHaveTextContent('Payée'))
  })
})
