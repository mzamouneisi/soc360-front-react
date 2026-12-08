export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '')
}

export function isLuhnValid(digits: string): boolean {
  let sum = 0
  let doubleDigit = false
  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let digit = Number(digits[i])
    if (doubleDigit) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
    doubleDigit = !doubleDigit
  }
  return sum % 10 === 0
}

export function isCardNumberValid(value: string): boolean {
  const digits = digitsOnly(value)
  return digits.length >= 13 && digits.length <= 19 && isLuhnValid(digits)
}

export function formatExpiryInput(value: string, previous: string): string {
  const digits = digitsOnly(value).slice(0, 6)
  if (digits.length < 2) return digits
  if (digits.length === 2) {
    const deleting = value.length < previous.length
    if (deleting && previous.startsWith(`${digits}/`)) {
      return value.endsWith('/') ? `${digits}/` : digits
    }
    const currentCentury = String(new Date().getFullYear()).slice(0, 2)
    return `${digits}/${currentCentury}`
  }
  return `${digits.slice(0, 2)}/${digits.slice(2)}`
}
