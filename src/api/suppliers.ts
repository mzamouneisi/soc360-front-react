import { api } from './client'
import type { ProspectNoteRequest, SupplierDto, SupplierRequest } from './types'

export const suppliersApi = {
  findAll: (socId?: number) => api.get<SupplierDto[]>('/suppliers', { socId }),
  create: (request: SupplierRequest) => api.post<SupplierDto>('/suppliers', request),
  update: (id: number, request: SupplierRequest) =>
    api.put<SupplierDto>(`/suppliers/${id}`, request),
  delete: (id: number) => api.delete<void>(`/suppliers/${id}`),
  addNote: (id: number, request: ProspectNoteRequest) =>
    api.post<SupplierDto>(`/suppliers/${id}/notes`, request),
  deleteNote: (id: number, noteId: number) =>
    api.delete<SupplierDto>(`/suppliers/${id}/notes/${noteId}`),
}
