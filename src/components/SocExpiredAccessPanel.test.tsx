import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { SocExpiredAccessPanel } from './SocExpiredAccessPanel'

const { getMock, updateMock, revokeMock, historyMock, successMock, confirmMock } = vi.hoisted(() => ({
  getMock: vi.fn(),
  updateMock: vi.fn(),
  revokeMock: vi.fn(),
  historyMock: vi.fn(),
  successMock: vi.fn().mockResolvedValue(undefined),
  confirmMock: vi.fn().mockResolvedValue(true),
}))

vi.mock('../api/license', () => ({
  socExpiredAccessApi: {
    get: getMock,
    update: updateMock,
    revoke: revokeMock,
    history: historyMock,
  },
}))

vi.mock('./dialog', () => ({
  dialog: { success: successMock, confirm: confirmMock },
}))

const dto = {
  id: 1,
  socId: 7,
  active: false,
  durationDays: 30,
  startDate: '2026-12-01',
  endDate: '2026-12-31',
  revokedAt: null,
  licenseExpired: true,
  mode: 'BLOCKED' as const,
  licenseAccessEndDate: null,
}

afterEach(() => vi.clearAllMocks())

describe('SocExpiredAccessPanel', () => {
  it('charge les paramètres et enregistre l’activation', async () => {
    getMock.mockResolvedValue(dto)
    updateMock.mockResolvedValue({ ...dto, active: true, durationDays: 15, endDate: '2026-12-16', mode: 'READ_ONLY' })

    render(<SocExpiredAccessPanel socId={7} />)

    await waitFor(() => expect(getMock).toHaveBeenCalledWith(7))
    const checkbox = document.getElementById('License.access.active.input') as HTMLInputElement
    await waitFor(() => expect(checkbox).toBeInTheDocument())
    fireEvent.click(checkbox)
    fireEvent.change(document.getElementById('License.access.duration.input') as HTMLInputElement, { target: { value: '15' } })
    fireEvent.click(document.getElementById('License.access.save') as HTMLButtonElement)

    await waitFor(() => expect(updateMock).toHaveBeenCalledWith(7, {
      active: true,
      durationDays: 15,
    }))
    expect(successMock).toHaveBeenCalled()
  })

  it('révoque après confirmation', async () => {
    getMock.mockResolvedValue({ ...dto, active: true, mode: 'READ_ONLY' })
    revokeMock.mockResolvedValue({ ...dto, active: false, revokedAt: '2026-12-21T10:00:00Z' })

    render(<SocExpiredAccessPanel socId={7} />)
    await waitFor(() => expect(getMock).toHaveBeenCalled())
    fireEvent.click(document.getElementById('License.access.revoke') as HTMLButtonElement)

    await waitFor(() => expect(revokeMock).toHaveBeenCalledWith(7))
    expect(confirmMock).toHaveBeenCalled()
  })

  it('affiche l’historique', async () => {
    getMock.mockResolvedValue(dto)
    historyMock.mockResolvedValue([{ id: 1, eventType: 'ACTIVATED', message: 'ok', username: 'admin', createdAt: '2026-12-01T10:00:00Z' }])

    render(<SocExpiredAccessPanel socId={7} />)
    await waitFor(() => expect(getMock).toHaveBeenCalled())
    fireEvent.click(document.getElementById('License.access.history.button') as HTMLButtonElement)

    expect(await screen.findByText('ACTIVATED')).toBeInTheDocument()
  })
})
