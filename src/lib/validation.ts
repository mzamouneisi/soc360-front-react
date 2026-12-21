/**
 * Validation d'une adresse de site web (http(s):// ou domaine contenant un point).
 * Une valeur vide est considérée invalide (utile pour le flag ; à filtrer avant l'enregistrement).
 */
export function isValidWebsite(value: string | null | undefined): boolean {
  const website = (value ?? '').trim()
  if (!website) {
    return false
  }
  try {
    const url = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`)
    return !!url.hostname && url.hostname.includes('.')
  } catch {
    return false
  }
}

/**
 * Validation d'une adresse email (format simple). Une valeur vide est considérée valide
 * (champ facultatif).
 */
export function isValidEmail(value: string | null | undefined): boolean {
  const email = (value ?? '').trim()
  if (!email) {
    return true
  }
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)
}

/**
 * Validation d'un numéro de téléphone : « + » optionnel en tête, chiffres, espaces, points,
 * tirets et parenthèses, avec entre 6 et 15 chiffres. Une valeur vide est considérée valide
 * (champ facultatif).
 */
export function isValidPhone(value: string | null | undefined): boolean {
  const phone = (value ?? '').trim()
  if (!phone) {
    return true
  }
  if (!/^\+?[0-9 ().\-]+$/.test(phone)) {
    return false
  }
  const digits = phone.replace(/\D/g, '')
  return digits.length >= 6 && digits.length <= 15
}

/**
 * Validation d'un numéro SIRET : 14 chiffres (espaces tolérés). Une valeur vide est
 * considérée valide (champ facultatif).
 */
export function isValidSiret(value: string | null | undefined): boolean {
  const siret = (value ?? '').replace(/\s/g, '')
  if (!siret) {
    return true
  }
  return /^\d{14}$/.test(siret)
}

/**
 * Validation d'un code NAF/APE : 4 chiffres + 1 lettre, avec point optionnel
 * (ex. 6202A, 73.11Z). Une valeur vide est considérée valide (champ facultatif).
 */
export function isValidNafCode(value: string | null | undefined): boolean {
  const code = (value ?? '').trim().toUpperCase()
  if (!code) {
    return true
  }
  return /^\d{2}\.?\d{2}[A-Z]$/.test(code)
}
