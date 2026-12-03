import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { PublicQuote } from './PublicQuote'
import type { PublicBillingDto } from '../api/types'

const { getMock, requestCodeMock, validateMock, rejectMock, pdfMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
  requestCodeMock: vi.fn(),
  validateMock: vi.fn(),
  rejectMock: vi.fn(),
  pdfMock: vi.fn(),
}))

vi.mock('../api/billing', () => ({
  publicBillingApi: {
    get: getMock,
    requestCode: requestCodeMock,
    validate: validateMock,
    reject: rejectMock,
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

const quote: PublicBillingDto = {
  number: 'D-2026-001',
  type: 'QUOTE',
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
  publicTokenExpiresAt: null,
  validityDays: 30,
  lines: [{ id: 1, description: 'Prestation', quantity: 1, unitPrice: 100, amount: 100 }],
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/devis-public/tok-devis']}>
      <Routes>
        <Route path="/devis-public/:token" element={<PublicQuote />} />
      </Routes>
    </MemoryRouter>,
  )
}

afterEach(() => {
  vi.clearAllMocks()
})

describe('PublicQuote', () => {
  it('affiche le devis et sa validité via le lien sécurisé', async () => {
    getMock.mockResolvedValue(quote)

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicQuote.status')).not.toBeNull())
    expect(getMock).toHaveBeenCalledWith('tok-devis')
    expect(document.getElementById('PublicQuote.status')).toHaveTextContent('Envoyé')
    expect(document.getElementById('PublicQuote.validity')).toHaveTextContent('30 jours')
  })

  it('affiche une erreur si le lien est invalide ou expiré', async () => {
    getMock.mockRejectedValue(new Error('Lien expiré'))

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicQuote.error')).not.toBeNull())
  })

  it('valide le devis après vérification par code e-mail', async () => {
    getMock.mockResolvedValue(quote)
    requestCodeMock.mockResolvedValue({ expiresAt: '2026-12-03T00:00:00Z', resendAfterSeconds: 60 })
    validateMock.mockResolvedValue({ ...quote, status: 'VALIDATED' })

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicQuote.validate')).not.toBeNull())
    fireEvent.click(document.getElementById('PublicQuote.validate') as HTMLElement)
    expect(document.getElementById('PublicQuote.verify.info')).toBeInTheDocument()
    fireEvent.click(document.getElementById('PublicQuote.verify.send') as HTMLElement)

    await waitFor(() => expect(requestCodeMock).toHaveBeenCalledWith('tok-devis'))
    await waitFor(() => expect(document.getElementById('PublicQuote.verify.code')).not.toBeNull())
    fireEvent.change(document.getElementById('PublicQuote.verify.code') as HTMLInputElement, {
      target: { value: '123456' },
    })
    fireEvent.click(document.getElementById('PublicQuote.verify.submit') as HTMLElement)

    await waitFor(() => expect(validateMock).toHaveBeenCalledWith('tok-devis', '123456'))
    await waitFor(() => expect(document.getElementById('PublicQuote.status')).toHaveTextContent('Validée'))
    expect(document.getElementById('PublicQuote.reject')).toBeNull()
  })

  it('ouvre le PDF public avec le jeton', async () => {
    getMock.mockResolvedValue(quote)
    pdfMock.mockResolvedValue('blob:pdf')
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicQuote.pdf')).not.toBeNull())
    fireEvent.click(document.getElementById('PublicQuote.pdf') as HTMLElement)

    await waitFor(() => expect(pdfMock).toHaveBeenCalledWith('tok-devis'))
    expect(open).toHaveBeenCalledWith('blob:pdf', '_blank', 'noopener')
    open.mockRestore()
  })

  it('rejette le devis avec commentaire et code', async () => {
    getMock.mockResolvedValue(quote)
    requestCodeMock.mockResolvedValue({ expiresAt: '2026-12-03T00:00:00Z', resendAfterSeconds: 60 })
    rejectMock.mockResolvedValue({ ...quote, status: 'REJECTED', rejectionComment: 'Trop cher' })

    renderPage()

    await waitFor(() => expect(document.getElementById('PublicQuote.reject')).not.toBeNull())
    fireEvent.click(document.getElementById('PublicQuote.reject') as HTMLElement)
    fireEvent.change(document.getElementById('PublicQuote.verify.comment') as HTMLTextAreaElement, {
      target: { value: 'Trop cher' },
    })
    fireEvent.click(document.getElementById('PublicQuote.verify.send') as HTMLElement)

    await waitFor(() => expect(requestCodeMock).toHaveBeenCalledWith('tok-devis'))
    await waitFor(() => expect(document.getElementById('PublicQuote.verify.code')).not.toBeNull())
    fireEvent.change(document.getElementById('PublicQuote.verify.code') as HTMLInputElement, {
      target: { value: '654321' },
    })
    fireEvent.click(document.getElementById('PublicQuote.verify.submit') as HTMLElement)

    await waitFor(() => expect(rejectMock).toHaveBeenCalledWith('tok-devis', 'Trop cher', '654321'))
    await waitFor(() => expect(document.getElementById('PublicQuote.status')).toHaveTextContent('Rejeté'))
    expect(document.getElementById('PublicQuote.rejectionComment')).toHaveTextContent('Trop cher')
  })
})
