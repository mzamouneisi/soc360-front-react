import { describe, expect, it } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import { DialogHost, dialog } from './dialog'

describe('dialog prompt', () => {
  it('affiche une zone de texte multiligne et renvoie la valeur', async () => {
    render(<DialogHost />)

    let result: Promise<string | null>
    act(() => {
      result = dialog.prompt('Motif du rejet', '', { multiline: true })
    })

    const textarea = await screen.findByRole('textbox')
    expect(textarea.tagName).toBe('TEXTAREA')
    expect(document.getElementById('dialog-input')).toBeNull()

    fireEvent.change(textarea, { target: { value: 'Trop cher' } })
    fireEvent.click(document.getElementById('dialog-confirm') as HTMLElement)

    await expect(result!).resolves.toBe('Trop cher')
  })

  it('garde un champ simple quand le prompt n’est pas multiligne', async () => {
    render(<DialogHost />)

    let result: Promise<string | null>
    act(() => {
      result = dialog.prompt('Motif')
    })

    const input = await screen.findByRole('textbox')
    expect(input.tagName).toBe('INPUT')
    expect(document.getElementById('dialog-textarea')).toBeNull()

    fireEvent.click(document.getElementById('dialog-cancel') as HTMLElement)
    await expect(result!).resolves.toBeNull()
  })
})
