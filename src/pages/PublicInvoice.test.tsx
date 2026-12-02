import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { PublicInvoice } from './PublicInvoice'
import type { PublicBillingDto } from '../api/types'

const { getMock, validateMock, rejectMock, payMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
  validateMock: vi.fn(),
  rejectMock: vi.fn(),
  payMock: vi.fn(),
}))

vi.mock('../api/billing', () => ({
  publicBillingApi: {
    get: getMock,
    validate: validateMock,
    reject: rejectMock,
    pay: payMock,
  },
}))

vi.mock('../components/dialog', () => ({
  dialog: {
    success: vi.fn(),
    error: vi.fn(),
    confirm: vi.fn().mockResolvedValue(true),
    prompt: vi.fn().mockResolvedValue('Litige'),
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
  it('affiche la facture via le lien sécurisé', async () => {
    getMock.mockResolvedValue(invoice)

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).not.toBeNull())
    expect(getMock).toHaveBeenCalledWith('tok')
    expect(document.getElementById('PublicInvoice.number')).toHaveTextContent('F-2026-001')
    expect(document.getElementById('PublicInvoice.status')).toHaveTextContent('Envoyé')
    expect(document.getElementById('PublicInvoice.totalTtc')?.textContent).toContain('120')
  })

  it('valide la facture et permet ensuite le paiement', async () => {
    getMock.mockResolvedValue(invoice)
    validateMock.mockResolvedValue({ ...invoice, status: 'VALIDATED' })

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicInvoice.validate')).not.toBeNull())
    fireEvent.click(document.getElementById('PublicInvoice.validate') as HTMLElement)

    await waitFor(() => expect(validateMock).toHaveBeenCalledWith('tok'))
    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).toHaveTextContent('Validée'))
    expect(document.getElementById('PublicInvoice.reject')).toBeNull()
    expect(document.getElementById('PublicInvoice.pay')).not.toBeNull()
  })

  it('paie la facture validée via le lien', async () => {
    getMock.mockResolvedValue({ ...invoice, status: 'VALIDATED' })
    payMock.mockResolvedValue({ ...invoice, status: 'PAID' })

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicInvoice.pay')).not.toBeNull())
    fireEvent.click(document.getElementById('PublicInvoice.pay') as HTMLElement)

    await waitFor(() => expect(payMock).toHaveBeenCalledWith('tok'))
    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).toHaveTextContent('Payée'))
  })

  it('rejette la facture avec un commentaire obligatoire', async () => {
    getMock.mockResolvedValue(invoice)
    rejectMock.mockResolvedValue({ ...invoice, status: 'REJECTED', rejectionComment: 'Litige' })

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicInvoice.reject')).not.toBeNull())
    fireEvent.click(document.getElementById('PublicInvoice.reject') as HTMLElement)

    await waitFor(() => expect(rejectMock).toHaveBeenCalledWith('tok', 'Litige'))
    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).toHaveTextContent('Rejeté'))
    expect(document.getElementById('PublicInvoice.rejectionComment')).toHaveTextContent('Litige')
    expect(document.getElementById('PublicInvoice.validate')).toBeNull()
    expect(document.getElementById('PublicInvoice.reject')).toBeNull()
  })
})
