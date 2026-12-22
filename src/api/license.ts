import { api } from './client'

export type LicenseAccessMode = 'NORMAL' | 'READ_ONLY' | 'BLOCKED'

export interface ExpiredAccessDto {
  id: number | null
  socId: number
  active: boolean
  durationDays: number
  startDate: string | null
  endDate: string | null
  revokedAt: string | null
  licenseExpired: boolean
  mode: LicenseAccessMode
  licenseAccessEndDate: string | null
}

export interface ExpiredAccessPayload {
  active: boolean
  durationDays: number
  startDate?: string | null
}

export interface AccessHistoryDto {
  id: number
  eventType: string
  message: string | null
  username: string | null
  createdAt: string
}

export interface LicenseConfigDto {
  defaultDurationDays: number
  trialDefaultDays: number
}

export interface LicenseConfigUpdate {
  defaultDurationDays?: number
  trialDefaultDays?: number
}

export const licenseConfigApi = {
  get: () => api.get<LicenseConfigDto>('/license/config'),
  update: (payload: LicenseConfigUpdate) =>
    api.put<LicenseConfigDto>('/license/config', payload),
}

export const socExpiredAccessApi = {
  get: (socId: number) => api.get<ExpiredAccessDto>(`/socs/${socId}/expired-access`),
  update: (socId: number, payload: ExpiredAccessPayload) =>
    api.put<ExpiredAccessDto>(`/socs/${socId}/expired-access`, payload),
  revoke: (socId: number) => api.post<ExpiredAccessDto>(`/socs/${socId}/expired-access/revoke`),
  history: (socId: number) => api.get<AccessHistoryDto[]>(`/socs/${socId}/expired-access/history`),
}

export type CompanyExportStatus = 'PENDING' | 'RUNNING' | 'READY' | 'FAILED'

export interface CompanyExportRequestDto {
  id: number
  socId: number
  requestedBy: string | null
  status: CompanyExportStatus
  fileName: string | null
  fileSize: number | null
  errorMessage: string | null
  createdAt: string
  completedAt: string | null
  downloadedAt: string | null
  downloadUrl: string | null
}

export const companyExportApi = {
  start: () => api.post<CompanyExportRequestDto>('/company-export/requests'),
  list: () => api.get<CompanyExportRequestDto[]>('/company-export/requests'),
  get: (id: number) => api.get<CompanyExportRequestDto>(`/company-export/requests/${id}`),
  retry: (id: number) => api.post<CompanyExportRequestDto>(`/company-export/requests/${id}/retry`),
  download: (id: number, fallbackName = 'export-societe.zip') =>
    api.download(`/company-export/requests/${id}/download`, fallbackName),
}
