import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { PositifInput, StrictPositifInput } from './PositifInput'

function Harness({ strict = false }: { strict?: boolean }) {
  const [value, setValue] = useState('')
  const [validity, setValidity] = useState<boolean | null>(null)
  const Component = strict ? StrictPositifInput : PositifInput
  return (
    <div>
      <Component
        id="num"
        value={value}
        onChange={setValue}
        onValidityChange={setValidity}
      />
      <span data-testid="validity">{validity === null ? 'null' : String(validity)}</span>
    </div>
  )
}

describe('PositifInput', () => {
  it('accepte zéro et bloque les signes', async () => {
    render(<Harness />)
    const input = screen.getByRole('spinbutton') as HTMLInputElement
    await waitFor(() => expect(screen.getByTestId('validity')).toHaveTextContent('null'))

    fireEvent.change(input, { target: { value: '0' } })
    await waitFor(() => expect(screen.getByTestId('validity')).toHaveTextContent('true'))

    fireEvent.change(input, { target: { value: '10' } })
    fireEvent.keyDown(input, { key: '-' })
    expect(input.value).toBe('10')

    fireEvent.change(input, { target: { value: '-5' } })
    expect(input.value).toBe('5')
    await waitFor(() => expect(screen.getByTestId('validity')).toHaveTextContent('true'))
  })

  it('exige une valeur strictement positive avec StrictPositifInput', async () => {
    render(<Harness strict />)
    const input = screen.getByRole('spinbutton') as HTMLInputElement

    fireEvent.change(input, { target: { value: '0' } })
    await waitFor(() => expect(screen.getByTestId('validity')).toHaveTextContent('false'))

    fireEvent.change(input, { target: { value: '1' } })
    await waitFor(() => expect(screen.getByTestId('validity')).toHaveTextContent('true'))
  })

  it('remplace une valeur vide par 0 à la sortie du champ (PositifInput)', async () => {
    render(<Harness />)
    const input = screen.getByRole('spinbutton') as HTMLInputElement

    fireEvent.change(input, { target: { value: '' } })
    fireEvent.blur(input)

    await waitFor(() => expect(input.value).toBe('0'))
    await waitFor(() => expect(screen.getByTestId('validity')).toHaveTextContent('true'))
  })

  it('expose le type de contrôle dans le DOM et aligne le nombre à droite', () => {
    render(<Harness />)
    const input = screen.getByRole('spinbutton')
    expect(input).toHaveAttribute('data-input', 'positif')
    expect(input).toHaveClass('text-right')
  })

  it('expose StrictPositifInput dans le DOM', () => {
    render(<Harness strict />)
    expect(screen.getByRole('spinbutton')).toHaveAttribute('data-input', 'strict-positif')
  })
})
