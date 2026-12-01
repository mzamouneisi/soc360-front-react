import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { PublicQuote } from './PublicQuote'
import { dialog } from '../components/dialog'
import type { PublicBillingDto } from '../api/types'

const { accessMock, validateMock, rejectMock, pdfMock } = vi.hoisted(() => ({
  accessMock: vi.fn(),
  validateMock: vi.fn(),
  rejectMock: vi.fn(),
  pdfMock: vi.fn(),
}))

vi.mock('../api/billing', () => ({
  publicBillingApi: {
    access: accessMock,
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
    prompt: vi.fn().mockResolvedValue('Trop cher'),
  },
}))

const quote: PublicBillingDto = {
  number: 'D-2026-001',
  type: 'QUOTE',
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
    <MemoryRouter initialEntries={['/devis-public/tok-devis']}>
      <Routes>
        <Route path="/devis-public/:token" element={<PublicQuote />} />
      </Routes>
    </MemoryRouter>,
  )
}

function accessQuote() {
  const input = document.getElementById('PublicQuote.code') as HTMLInputElement
  fireEvent.change(input, { target: { value: 'abcd2345' } })
  fireEvent.click(document.getElementById('PublicQuote.access') as HTMLElement)
}

afterEach(() => {
  vi.clearAllMocks()
})

describe('PublicQuote', () => {
  it('exige le code d’accès avant d’afficher le devis', () => {
    renderPage()

    expect(document.getElementById('PublicQuote.code')).not.toBeNull()
    expect(document.getElementById('PublicQuote.card')).toBeNull()
  })

  it('refuse un code invalide', async () => {
    accessMock.mockRejectedValue(new Error('Code d’accès invalide'))
    renderPage()

    accessQuote()

    await waitFor(() => expect(accessMock).toHaveBeenCalledWith('tok-devis', 'ABCD2345'))
    await waitFor(() => expect(document.getElementById('PublicQuote.accessError')).not.toBeNull())
  })

  it('affiche le récapitulatif et valide le devis', async () => {
    accessMock.mockResolvedValue(quote)
    validateMock.mockResolvedValue({ ...quote, status: 'VALIDATED' })
    renderPage()

    accessQuote()

    await waitFor(() => expect(document.getElementById('PublicQuote.status')).not.toBeNull())
    expect(document.getElementById('PublicQuote.number')).toHaveTextContent('D-2026-001')
    expect(document.getElementById('PublicQuote.status')).toHaveTextContent('Envoyé')

    fireEvent.click(document.getElementById('PublicQuote.validate') as HTMLElement)

    await waitFor(() => expect(validateMock).toHaveBeenCalledWith('tok-devis', 'ABCD2345'))
    await waitFor(() => expect(document.getElementById('PublicQuote.status')).toHaveTextContent('Validée'))
    expect(document.getElementById('PublicQuote.validatedNotice')).not.toBeNull()
    expect(document.getElementById('PublicQuote.reject')).toBeNull()
  })

  it('ouvre le PDF public avec le code d’accès', async () => {
    accessMock.mockResolvedValue(quote)
    pdfMock.mockResolvedValue('blob:pdf')
    const open = vi.spyOn(window, 'open').mockImplementation(() => null)

    renderPage()
    accessQuote()

    await waitFor(() => expect(document.getElementById('PublicQuote.pdf')).not.toBeNull())
    fireEvent.click(document.getElementById('PublicQuote.pdf') as HTMLElement)

    await waitFor(() => expect(pdfMock).toHaveBeenCalledWith('tok-devis', 'ABCD2345'))
    expect(open).toHaveBeenCalledWith('blob:pdf', '_blank', 'noopener')
    open.mockRestore()
  })

  it('rejette le devis avec un commentaire', async () => {
    accessMock.mockResolvedValue(quote)
    rejectMock.mockResolvedValue({ ...quote, status: 'REJECTED', rejectionComment: 'Trop cher' })
    renderPage()

    accessQuote()

    await waitFor(() => expect(document.getElementById('PublicQuote.reject')).not.toBeNull())
    fireEvent.click(document.getElementById('PublicQuote.reject') as HTMLElement)

    await waitFor(() => expect(rejectMock).toHaveBeenCalledWith('tok-devis', 'ABCD2345', 'Trop cher'))
    expect(vi.mocked(dialog.prompt).mock.calls[0][2]).toMatchObject({ multiline: true })
    await waitFor(() => expect(document.getElementById('PublicQuote.status')).toHaveTextContent('Rejeté'))
    expect(document.getElementById('PublicQuote.rejectedNotice')).not.toBeNull()
    expect(document.getElementById('PublicQuote.rejectionComment')).toHaveTextContent('Trop cher')
    expect(document.getElementById('PublicQuote.validate')).not.toBeNull()
    expect(document.getElementById('PublicQuote.reject')).toBeNull()
  })
})
