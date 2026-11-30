import { describe, expect, it } from 'vitest'
import { stripSigns } from './numberInput'

describe('stripSigns', () => {
  it('supprime les signes plus et moins', () => {
    expect(stripSigns('12')).toBe('12')
    expect(stripSigns('+12')).toBe('12')
    expect(stripSigns('-12')).toBe('12')
    expect(stripSigns('1-2+3')).toBe('123')
    expect(stripSigns('')).toBe('')
  })
})
