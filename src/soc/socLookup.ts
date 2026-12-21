import { authApi, type CompanyLookup } from '../api/auth'
import { ApiError } from '../api/client'
import type { SocDto } from '../api/types'

export function socToCompanyLookup(soc: SocDto): CompanyLookup {
  return {
    name: soc.name ?? null,
    infosWeb: soc.infosWeb ?? null,
    siret: soc.siret ?? null,
    codeNaf: soc.codeNaf ?? null,
    gerant: soc.gerant ?? null,
    categorieEntreprise: soc.categorieEntreprise ?? null,
    dateCreation: null,
    dateFermeture: null,
    website: soc.website ?? null,
    tel: null,
    street: soc.address?.street ?? null,
    zipCode: soc.address?.zipCode ?? null,
    city: soc.address?.city ?? null,
    country: soc.address?.country ?? null,
  }
}

/**
 * Vérifie si une société est connue dans la base officielle (recherche par SIRET
 * en priorité, sinon par nom). Retourne true si connue, false si inconnue,
 * null si la vérification est momentanément indisponible.
 */
export async function checkCompanyKnown(params: { name?: string; siret?: string }): Promise<boolean | null> {
  const name = params.name?.trim()
  const siret = params.siret?.replace(/\s/g, '').trim()
  if (!name && !siret) return null
  try {
    const results = await authApi.searchSoc(name || undefined, siret || undefined)
    if (!Array.isArray(results) || results.length === 0) return false
    if (siret) {
      return results.some((company) => (company.siret ?? '').replace(/\s/g, '') === siret)
    }
    return true
  } catch (err) {
    if (err instanceof ApiError && err.status === 404) return false
    return null
  }
}
