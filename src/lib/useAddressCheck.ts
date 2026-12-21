import { useEffect, useRef, useState } from 'react'
import { isKnownCountry } from './countries'
import {
  frenchCityMatchesPostalCode,
  frenchStreetExists,
  isFranceCountry,
} from './frenchAddress'

export interface AddressCheckResult {
  countryValid: boolean | null
  postalCodeValid: boolean | null
  cityValid: boolean | null
  streetValid: boolean | null
  verifyCity: () => Promise<void>
  verifyStreet: () => Promise<void>
}

/**
 * Contrôle en direct des champs d'adresse d'une société :
 * - pays connu, code postal valide (5 chiffres en France) ;
 * - ville et rue vérifiées en France via la BAN à la sortie du champ (« onBlur »),
 *   icône d'avertissement si inconnues.
 */
export function useAddressCheck(
  country: string,
  zipCode: string,
  city: string,
  street: string,
): AddressCheckResult {
  const [cityValid, setCityValid] = useState<boolean | null>(null)
  const [streetValid, setStreetValid] = useState<boolean | null>(null)
  const cityRequest = useRef(0)
  const streetRequest = useRef(0)

  useEffect(() => {
    cityRequest.current += 1
    streetRequest.current += 1
    setCityValid(null)
    setStreetValid(null)
  }, [country, zipCode, city, street])

  const countryTrim = country.trim()
  const postalTrim = zipCode.trim()
  const countryValid = countryTrim ? isKnownCountry(countryTrim) : null
  const postalCodeValid = postalTrim
    ? isFranceCountry(country)
      ? /^\d{5}$/.test(postalTrim)
      : /^[A-Za-z0-9 -]{2,20}$/.test(postalTrim)
    : null

  async function verifyCity(): Promise<void> {
    const value = city.trim()
    if (!value) {
      setCityValid(null)
      return
    }
    if (!isFranceCountry(country)) {
      setCityValid(true)
      return
    }
    if (!/^\d{5}$/.test(postalTrim)) {
      setCityValid(false)
      return
    }
    const requestId = ++cityRequest.current
    const matches = await frenchCityMatchesPostalCode(value, postalTrim)
    if (cityRequest.current === requestId) {
      setCityValid(matches)
    }
  }

  async function verifyStreet(): Promise<void> {
    const value = street.trim()
    if (!value) {
      setStreetValid(null)
      return
    }
    if (!isFranceCountry(country)) {
      setStreetValid(true)
      return
    }
    if (!/^\d{5}$/.test(postalTrim)) {
      setStreetValid(false)
      return
    }
    const requestId = ++streetRequest.current
    const exists = await frenchStreetExists(value, postalTrim)
    if (streetRequest.current === requestId) {
      setStreetValid(exists)
    }
  }

  return { countryValid, postalCodeValid, cityValid, streetValid, verifyCity, verifyStreet }
}
