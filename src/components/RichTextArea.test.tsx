import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { RichTextArea } from './RichTextArea'

function Harness() {
  const [value, setValue] = useState('Texte à colorer')
  return <RichTextArea id="Rich" value={value} onChange={setValue} />
}

describe('RichTextArea', () => {
  it('affiche la palette de mise en forme commune', () => {
    render(<Harness />)

    expect(document.getElementById('Rich.toolbar')).not.toBeNull()
    for (const control of ['title', 'bold', 'italic', 'underline', 'list', 'font', 'fontSize', 'color']) {
      expect(document.getElementById(`Rich.${control}`)).not.toBeNull()
    }
    expect(document.getElementById('Rich.color.dc2626')).not.toBeNull()
    expect(screen.getByRole('textbox')).toBeInTheDocument()
  })

  it('applique une couleur à la sélection', async () => {
    render(<Harness />)

    const editor = document.getElementById('Rich.input') as HTMLDivElement
    const range = document.createRange()
    range.selectNodeContents(editor)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)

    const swatch = document.getElementById('Rich.color.dc2626') as HTMLElement
    fireEvent.mouseDown(swatch)
    fireEvent.click(swatch)

    await waitFor(() => expect(editor.innerHTML).toContain('Texte à colorer'))
    expect(editor.innerHTML).toMatch(/color/i)
    expect(editor.innerHTML).toMatch(/dc2626|220,\s*38,\s*38/i)
  })

  it('applique le style Titre au bloc sélectionné', async () => {
    render(<Harness />)

    const editor = document.getElementById('Rich.input') as HTMLDivElement
    editor.innerHTML = '<p>Texte titre</p>'
    const paragraph = editor.querySelector('p') as HTMLParagraphElement
    const range = document.createRange()
    range.selectNodeContents(paragraph)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)

    const button = document.getElementById('Rich.title') as HTMLElement
    fireEvent.mouseDown(button)
    fireEvent.click(button)

    await waitFor(() => expect(paragraph.getAttribute('style')).toContain('font-size: 24px'))
    expect(paragraph.style.fontWeight).toBe('bold')
    expect(paragraph.style.marginBottom).toBe('16px')
    expect(paragraph.textContent).toBe('Texte titre')
  })
})
