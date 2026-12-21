import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '../api/client'

const { searchSoc } = vi.hoisted(() => ({ searchSoc: vi.fn() }))
vi.mock('../api/auth', () => ({ authApi: { searchSoc } }))

import { checkCompanyKnown } from './socLookup'

describe('checkCompanyKnown', () => {
  beforeEach(() => {
    searchSoc.mockReset()
  })

  it('retourne true si le SIRET recherché est trouvé', async () => {
    searchSoc.mockResolvedValue([{ siret: '123 456 789 00011', name: 'Acme' }])
    expect(await checkCompanyKnown({ siret: '12345678900011' })).toBe(true)
    expect(searchSoc).toHaveBeenCalledWith(undefined, '12345678900011')
  })

  it('retourne false si un autre SIRET est renvoyé', async () => {
    searchSoc.mockResolvedValue([{ siret: '99999999900011', name: 'Autre' }])
    expect(await checkCompanyKnown({ siret: '12345678900011' })).toBe(false)
  })

  it('retourne false si aucun résultat ou 404', async () => {
    searchSoc.mockResolvedValueOnce([])
    expect(await checkCompanyKnown({ name: 'Inconnue' })).toBe(false)
    searchSoc.mockRejectedValueOnce(new ApiError(404, 'Aucune société trouvée'))
    expect(await checkCompanyKnown({ siret: '12345678900011' })).toBe(false)
  })

  it('retourne true si la recherche par nom renvoie au moins une société', async () => {
    searchSoc.mockResolvedValue([{ siret: null, name: 'Acme' }])
    expect(await checkCompanyKnown({ name: 'Acme' })).toBe(true)
  })

  it('retourne null si la vérification est indisponible', async () => {
    searchSoc.mockRejectedValue(new ApiError(503, 'Indisponible'))
    expect(await checkCompanyKnown({ siret: '12345678900011' })).toBeNull()
  })
})
