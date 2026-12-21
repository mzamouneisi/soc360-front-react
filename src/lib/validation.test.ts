import { describe, expect, it } from 'vitest'
import { isValidNafCode, isValidPhone, isValidSiret } from './validation'

describe('isValidPhone', () => {
  it('accepte les numéros valides', () => {
    expect(isValidPhone('0102030405')).toBe(true)
    expect(isValidPhone('01 02 03 04 05')).toBe(true)
    expect(isValidPhone('01.02.03.04.05')).toBe(true)
    expect(isValidPhone('+33 1 23 45 67 89')).toBe(true)
    expect(isValidPhone('(01) 23 45 67 89')).toBe(true)
  })

  it('accepte un champ vide', () => {
    expect(isValidPhone('')).toBe(true)
    expect(isValidPhone(null)).toBe(true)
    expect(isValidPhone(undefined)).toBe(true)
  })

  it('refuse les numéros invalides', () => {
    expect(isValidPhone('abc')).toBe(false)
    expect(isValidPhone('------')).toBe(false)
    expect(isValidPhone('12345')).toBe(false)
    expect(isValidPhone('1234567890123456')).toBe(false)
    expect(isValidPhone('++331234')).toBe(false)
    expect(isValidPhone('01/02/03')).toBe(false)
  })
})

describe('isValidSiret', () => {
  it('accepte 14 chiffres avec ou sans espaces et un champ vide', () => {
    expect(isValidSiret('12345678900011')).toBe(true)
    expect(isValidSiret('123 456 789 00011')).toBe(true)
    expect(isValidSiret('')).toBe(true)
    expect(isValidSiret(null)).toBe(true)
  })

  it('refuse un SIRET de mauvaise longueur ou contenant des lettres', () => {
    expect(isValidSiret('123')).toBe(false)
    expect(isValidSiret('1234567890001A')).toBe(false)
    expect(isValidSiret('123456789000111')).toBe(false)
  })
})

describe('isValidNafCode', () => {
  it('accepte les codes NAF valides et un champ vide', () => {
    expect(isValidNafCode('6202A')).toBe(true)
    expect(isValidNafCode('73.11Z')).toBe(true)
    expect(isValidNafCode('7311z')).toBe(true)
    expect(isValidNafCode('')).toBe(true)
  })

  it('refuse les codes NAF invalides', () => {
    expect(isValidNafCode('abc')).toBe(false)
    expect(isValidNafCode('620')).toBe(false)
    expect(isValidNafCode('6202AA')).toBe(false)
  })
})
