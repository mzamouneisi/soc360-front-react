import { useEffect, useState } from 'react'
import { isValidNafCode, isValidSiret } from '../lib/validation'
import { checkCompanyKnown } from './socLookup'

export interface CompanyCheckResult {
  siretFormatValid: boolean | null
  siretFlag: boolean | null
  nameFlag: boolean | null
  nafFlag: boolean | null
  known: boolean | null
  checking: boolean
}

/**
 * Contrôle en direct des champs d'une société :
 * - format du SIRET (14 chiffres) et du code NAF ;
 * - existence de la société dans la base officielle (recherche par SIRET si renseigné,
 *   sinon par nom) → false (icône avertissement) si inconnue.
 */
export function useCompanyCheck(name: string, siret: string, codeNaf: string): CompanyCheckResult {
  const [known, setKnown] = useState<boolean | null>(null)
  const [checking, setChecking] = useState(false)
  const nameTrim = name.trim()
  const siretTrim = siret.trim()
  const siretFormatValid = siretTrim ? isValidSiret(siretTrim) : null

  useEffect(() => {
    let cancelled = false
    setKnown(null)
    if (siretTrim) {
      if (!isValidSiret(siretTrim)) {
        setChecking(false)
        return
      }
    } else if (nameTrim.length < 2) {
      setChecking(false)
      return
    }
    const timer = window.setTimeout(async () => {
      setChecking(true)
      const result = await checkCompanyKnown(
        siretTrim ? { siret: siretTrim } : { name: nameTrim },
      )
      if (!cancelled) {
        setKnown(result)
        setChecking(false)
      }
    }, 700)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [siretTrim, nameTrim])

  const siretFlag = !siretTrim ? null : siretFormatValid === false ? false : known
  const nameFlag = !nameTrim ? null : siretTrim ? (siretFormatValid ? known : null) : known
  const nafFlag = codeNaf.trim() ? isValidNafCode(codeNaf) : null

  return { siretFormatValid, siretFlag, nameFlag, nafFlag, known, checking }
}
