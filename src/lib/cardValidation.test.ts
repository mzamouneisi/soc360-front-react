import { describe, expect, it } from 'vitest'
import { digitsOnly, formatExpiryInput, isCardNumberValid, isLuhnValid } from './cardValidation'

describe('cardValidation', () => {
  it('accepte une carte de test Stripe valide', () => {
    expect(isCardNumberValid('4242 4242 4242 4242')).toBe(true)
    expect(isCardNumberValid('5555 5555 5555 4444')).toBe(true)
  })

  it('refuse un numéro invalide', () => {
    expect(isLuhnValid('1234567890123')).toBe(false)
    expect(isCardNumberValid('1234 5678 9012 3456')).toBe(false)
    expect(isCardNumberValid('4242')).toBe(false)
  })

  it('normalise les séparateurs', () => {
    expect(digitsOnly('4242-4242 4242.4242')).toBe('4242424242424242')
  })

  it('ajoute automatiquement le siècle après le mois', () => {
    expect(formatExpiryInput('12', '1')).toBe('12/20')
    expect(formatExpiryInput('12/3', '12/20')).toBe('12/3')
    expect(formatExpiryInput('122030', '12/203')).toBe('12/2030')
    expect(formatExpiryInput('12', '12/20')).toBe('12')
  })
})
