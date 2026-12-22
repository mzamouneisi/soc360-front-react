import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, waitFor } from '@testing-library/react'
import { CompanyExportButton } from './CompanyExportButton'

const { startMock, retryMock, downloadMock, getMock } = vi.hoisted(() => ({
  startMock: vi.fn(),
  retryMock: vi.fn(),
  downloadMock: vi.fn(),
  getMock: vi.fn(),
}))

vi.mock('../api/license', () => ({
  companyExportApi: {
    start: startMock,
    retry: retryMock,
    download: downloadMock,
    get: getMock,
  },
}))

const req = (overrides = {}) => ({
  id: 1,
  socId: 1,
  requestedBy: 'resp',
  status: 'READY',
  fileName: 'export.zip',
  fileSize: 10,
  errorMessage: null,
  createdAt: '2026-12-21T10:00:00Z',
  completedAt: null,
  downloadedAt: null,
  downloadUrl: '/api/company-export/requests/1/download',
  ...overrides,
})

afterEach(() => vi.clearAllMocks())

describe('CompanyExportButton', () => {
  it('lance l’export et télécharge quand prêt', async () => {
    startMock.mockResolvedValue(req())
    downloadMock.mockResolvedValue(undefined)

    render(<CompanyExportButton />)
    fireEvent.click(document.getElementById('License.export.button') as HTMLButtonElement)

    await waitFor(() => expect(startMock).toHaveBeenCalled())
    await waitFor(() => expect(downloadMock).toHaveBeenCalledWith(1, 'export.zip'))
  })

  it('propose de relancer après échec', async () => {
    startMock.mockResolvedValue(req({ status: 'FAILED', errorMessage: 'boom' }))
    retryMock.mockResolvedValue(req())
    downloadMock.mockResolvedValue(undefined)

    render(<CompanyExportButton />)
    fireEvent.click(document.getElementById('License.export.button') as HTMLButtonElement)

    const retry = await waitFor(() => {
      const el = document.getElementById('License.export.retry')
      if (!el) throw new Error('retry absent')
      return el
    })
    fireEvent.click(retry)

    await waitFor(() => expect(retryMock).toHaveBeenCalledWith(1))
    await waitFor(() => expect(downloadMock).toHaveBeenCalled())
  })
})
