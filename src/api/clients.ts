import { api } from './client'
import type { ClientDto, ClientRequest, ProspectNoteRequest } from './types'

export const clientsApi = {
  findAll: (socId?: number) => api.get<ClientDto[]>('/clients', { socId }),
  create: (request: ClientRequest) => api.post<ClientDto>('/clients', request),
  update: (id: number, request: ClientRequest) =>
    api.put<ClientDto>(`/clients/${id}`, request),
  delete: (id: number) => api.delete<void>(`/clients/${id}`),
  addNote: (id: number, request: ProspectNoteRequest) =>
    api.post<ClientDto>(`/clients/${id}/notes`, request),
  deleteNote: (id: number, noteId: number) =>
    api.delete<ClientDto>(`/clients/${id}/notes/${noteId}`),
}
