import { beforeEach, describe, expect, it, vi } from 'vitest'

const { api } = vi.hoisted(() => ({
  api: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    download: vi.fn(),
  },
}))

vi.mock('./client', () => ({ api }))

import { companyExportApi, licenseConfigApi, socExpiredAccessApi } from './license'

beforeEach(() => vi.clearAllMocks())

describe('license API', () => {
  it('licenseConfigApi', () => {
    licenseConfigApi.get()
    licenseConfigApi.update({ defaultDurationDays: 45 })
    expect(api.get).toHaveBeenCalledWith('/license/config')
    expect(api.put).toHaveBeenCalledWith('/license/config', { defaultDurationDays: 45 })
  })

  it('socExpiredAccessApi', () => {
    socExpiredAccessApi.get(5)
    socExpiredAccessApi.update(5, { active: true, durationDays: 10, startDate: '2026-12-01' })
    socExpiredAccessApi.revoke(5)
    socExpiredAccessApi.history(5)
    expect(api.get).toHaveBeenCalledWith('/socs/5/expired-access')
    expect(api.put).toHaveBeenCalledWith('/socs/5/expired-access', { active: true, durationDays: 10, startDate: '2026-12-01' })
    expect(api.post).toHaveBeenCalledWith('/socs/5/expired-access/revoke')
    expect(api.get).toHaveBeenCalledWith('/socs/5/expired-access/history')
  })

  it('companyExportApi', () => {
    companyExportApi.start()
    companyExportApi.list()
    companyExportApi.get(2)
    companyExportApi.retry(2)
    companyExportApi.download(2, 'export.zip')
    expect(api.post).toHaveBeenCalledWith('/company-export/requests')
    expect(api.get).toHaveBeenCalledWith('/company-export/requests')
    expect(api.get).toHaveBeenCalledWith('/company-export/requests/2')
    expect(api.post).toHaveBeenCalledWith('/company-export/requests/2/retry')
    expect(api.download).toHaveBeenCalledWith('/company-export/requests/2/download', 'export.zip')
  })
})
