import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { PublicInvoice } from './PublicInvoice'
import type { PublicBillingDto } from '../api/types'

const { accessMock, validateMock, rejectMock, payMock, pdfMock } = vi.hoisted(() => ({
  accessMock: vi.fn(),
  validateMock: vi.fn(),
  rejectMock: vi.fn(),
  payMock: vi.fn(),
  pdfMock: vi.fn(),
}))

vi.mock('../api/billing', () => ({
  publicBillingApi: {
    access: accessMock,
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
    prompt: vi.fn().mockResolvedValue('Litige'),
  },
}))

const invoice: PublicBillingDto = {
  number: 'F-2026-001',
  type: 'INVOICE',
  status: 'SENT',
  issueDate: '2026-11-27',
  clientName: 'Client Test',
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

function accessInvoice(code = 'abcd2345') {
  fireEvent.change(document.getElementById('PublicInvoice.code') as HTMLInputElement, {
    target: { value: code },
  })
  fireEvent.click(document.getElementById('PublicInvoice.access') as HTMLElement)
}

afterEach(() => {
  vi.clearAllMocks()
})

describe('PublicInvoice', () => {
  it('exige le code d’accès avant d’afficher la facture', () => {
    renderPage()

    expect(document.getElementById('PublicInvoice.code')).not.toBeNull()
    expect(document.getElementById('PublicInvoice.card')).toBeNull()
  })

  it('affiche la facture et son statut après saisie du code', async () => {
    accessMock.mockResolvedValue(invoice)

    renderPage()
    accessInvoice()

    await waitFor(() => expect(accessMock).toHaveBeenCalledWith('tok', 'ABCD2345'))
    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).not.toBeNull())
    expect(document.getElementById('PublicInvoice.number')).toHaveTextContent('F-2026-001')
    expect(document.getElementById('PublicInvoice.status')).toHaveTextContent('Envoyé')
    expect(document.getElementById('PublicInvoice.totalTtc')?.textContent).toContain('120')
  })

  it('valide la facture via le lien public', async () => {
    accessMock.mockResolvedValue(invoice)
    validateMock.mockResolvedValue({ ...invoice, status: 'VALIDATED' })

    renderPage()
    accessInvoice()

    await waitFor(() => expect(document.getElementById('PublicInvoice.validate')).not.toBeNull())
    fireEvent.click(document.getElementById('PublicInvoice.validate') as HTMLElement)

    await waitFor(() => expect(validateMock).toHaveBeenCalledWith('tok', 'ABCD2345'))
    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).toHaveTextContent('Validée'))
    expect(document.getElementById('PublicInvoice.reject')).toBeNull()
    expect(document.getElementById('PublicInvoice.pay')).not.toBeNull()
  })

  it('paie la facture validée via le lien public', async () => {
    accessMock.mockResolvedValue({ ...invoice, status: 'VALIDATED' })
    payMock.mockResolvedValue({ ...invoice, status: 'PAID' })

    renderPage()
    accessInvoice()

    await waitFor(() => expect(document.getElementById('PublicInvoice.pay')).not.toBeNull())
    fireEvent.click(document.getElementById('PublicInvoice.pay') as HTMLElement)

    await waitFor(() => expect(payMock).toHaveBeenCalledWith('tok', 'ABCD2345'))
    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).toHaveTextContent('Payée'))
  })

  it('rejette la facture avec un commentaire obligatoire', async () => {
    accessMock.mockResolvedValue(invoice)
    rejectMock.mockResolvedValue({ ...invoice, status: 'REJECTED', rejectionComment: 'Litige' })

    renderPage()
    accessInvoice()

    await waitFor(() => expect(document.getElementById('PublicInvoice.reject')).not.toBeNull())
    fireEvent.click(document.getElementById('PublicInvoice.reject') as HTMLElement)

    await waitFor(() => expect(rejectMock).toHaveBeenCalledWith('tok', 'ABCD2345', 'Litige'))
    await waitFor(() => expect(document.getElementById('PublicInvoice.status')).toHaveTextContent('Rejeté'))
    expect(document.getElementById('PublicInvoice.rejectionComment')).toHaveTextContent('Litige')
    expect(document.getElementById('PublicInvoice.validate')).not.toBeNull()
    expect(document.getElementById('PublicInvoice.reject')).toBeNull()
  })
})
