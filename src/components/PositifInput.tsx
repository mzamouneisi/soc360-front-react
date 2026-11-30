import { useEffect, useRef } from 'react'
import type { InputHTMLAttributes } from 'react'
import { Input } from './ui'
import { stripSigns } from '../lib/numberInput'

function isValidValue(value: string, strict: boolean): boolean | null {
  if (value.trim() === '') return null
  const number = Number(value)
  if (!Number.isFinite(number)) return false
  return strict ? number > 0 : number >= 0
}

type PositiveInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'onChange' | 'onKeyDown'
> & {
  value: string
  onChange: (value: string) => void
  /** Remonte la validité : null = vide, true = valide, false = invalide. */
  onValidityChange?: (valid: boolean | null) => void
}

/**
 * Valide une valeur numérique : vide → null ; `strict` impose > 0, sinon ≥ 0.
 * Les signes « + » et « - » ne sont jamais autorisés.
 */
export function isPositiveValue(value: string, strict = false): boolean | null {
  return isValidValue(value, strict)
}

function PositiveInputBase({
  strict = false,
  value,
  onChange,
  onValidityChange,
  onBlur,
  className = '',
  ...rest
}: PositiveInputProps & { strict?: boolean }) {
  const validity = isValidValue(value, strict)
  const validityRef = useRef(onValidityChange)
  validityRef.current = onValidityChange

  useEffect(() => {
    validityRef.current?.(validity)
  }, [validity])

  return (
    <Input
      {...rest}
      type="number"
      inputMode="decimal"
      data-input={strict ? 'strict-positif' : 'positif'}
      className={`text-right ${className}`}
      value={value}
      onKeyDown={(event) => {
        if (event.key === '-' || event.key === '+') {
          event.preventDefault()
        }
      }}
      onChange={(event) => {
        onChange(stripSigns(event.target.value))
      }}
      onBlur={(event) => {
        if (event.currentTarget.value === '' && !strict) onChange('0')
        onBlur?.(event)
      }}
    />
  )
}

/** Prix et montants : valeur vide autorisée (puis 0), sinon ≥ 0. Signes interdits. */
export function PositifInput(props: PositiveInputProps) {
  return <PositiveInputBase {...props} strict={false} />
}

/** Quantités strictement positives : > 0. Signes interdits. */
export function StrictPositifInput(props: PositiveInputProps) {
  return <PositiveInputBase {...props} strict />
}
