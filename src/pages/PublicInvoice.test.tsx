import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { PublicInvoice } from './PublicInvoice'
import type { PublicBillingDto } from '../api/types'

const { getMock, requestCodeMock, validateMock, rejectMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
  requestCodeMock: vi.fn(),
  validateMock: vi.fn(),
  rejectMock: vi.fn(),
}))

vi.mock('../api/billing', () => ({
  publicBillingApi: {
    get: getMock,
    requestCode: requestCodeMock,
    validate: validateMock,
    reject: rejectMock,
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

  it('ne propose pas le paiement (pas de système de paiement)', async () => {
    getMock.mockResolvedValue(invoice)

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).not.toBeNull())
    expect(document.getElementById('PublicInvoice.pay')).toBeNull()
  })

  it('valide la facture après vérification par code e-mail', async () => {
    getMock.mockResolvedValue(invoice)
    requestCodeMock.mockResolvedValue({ expiresAt: '2026-12-03T00:00:00Z', resendAfterSeconds: 60 })
    validateMock.mockResolvedValue({ ...invoice, status: 'VALIDATED' })

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicInvoice.validate')).not.toBeNull())
    fireEvent.click(document.getElementById('PublicInvoice.validate') as HTMLElement)
    fireEvent.click(document.getElementById('PublicInvoice.verify.send') as HTMLElement)

    await waitFor(() => expect(requestCodeMock).toHaveBeenCalledWith('tok'))
    await waitFor(() => expect(document.getElementById('PublicInvoice.verify.code')).not.toBeNull())
    fireEvent.change(document.getElementById('PublicInvoice.verify.code') as HTMLInputElement, {
      target: { value: '123456' },
    })
    fireEvent.click(document.getElementById('PublicInvoice.verify.submit') as HTMLElement)

    await waitFor(() => expect(validateMock).toHaveBeenCalledWith('tok', '123456'))
    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).toHaveTextContent('Validée'))
    expect(document.getElementById('PublicInvoice.reject')).toBeNull()
  })

  it('rejette la facture avec commentaire et code', async () => {
    getMock.mockResolvedValue(invoice)
    requestCodeMock.mockResolvedValue({ expiresAt: '2026-12-03T00:00:00Z', resendAfterSeconds: 60 })
    rejectMock.mockResolvedValue({ ...invoice, status: 'REJECTED', rejectionComment: 'Litige' })

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicInvoice.reject')).not.toBeNull())
    fireEvent.click(document.getElementById('PublicInvoice.reject') as HTMLElement)
    fireEvent.change(document.getElementById('PublicInvoice.verify.comment') as HTMLTextAreaElement, {
      target: { value: 'Litige' },
    })
    fireEvent.click(document.getElementById('PublicInvoice.verify.send') as HTMLElement)

    await waitFor(() => expect(requestCodeMock).toHaveBeenCalledWith('tok'))
    await waitFor(() => expect(document.getElementById('PublicInvoice.verify.code')).not.toBeNull())
    fireEvent.change(document.getElementById('PublicInvoice.verify.code') as HTMLInputElement, {
      target: { value: '654321' },
    })
    fireEvent.click(document.getElementById('PublicInvoice.verify.submit') as HTMLElement)

    await waitFor(() => expect(rejectMock).toHaveBeenCalledWith('tok', 'Litige', '654321'))
    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).toHaveTextContent('Rejeté'))
    expect(document.getElementById('PublicInvoice.rejectionComment')).toHaveTextContent('Litige')
  })
})
