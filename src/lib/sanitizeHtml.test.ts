import { describe, expect, it } from 'vitest'
import { hasHtmlTags, sanitizeHtml } from './sanitizeHtml'

describe('sanitizeHtml', () => {
  it('conserve la mise en forme autorisée', () => {
    const out = sanitizeHtml(
      '<h2>Titre</h2><p><b>Gras</b> <u>Souligné</u> <font color="#ff0000" size="5">Rouge</font></p>',
    )

    expect(out).toContain('<h2>Titre</h2>')
    expect(out).toContain('<b>Gras</b>')
    expect(out).toContain('<u>Souligné</u>')
    expect(out).toContain('color="#ff0000"')
    expect(out).toContain('size="5"')
  })

  it('supprime les scripts, images et gestionnaires d’événements', () => {
    const out = sanitizeHtml(
      '<p onclick="alert(1)">Texte<script>alert(1)</script><img src="x" onerror="alert(1)"></p>',
    )

    expect(out).not.toContain('script')
    expect(out).not.toContain('onclick')
    expect(out).not.toContain('img')
    expect(out).toContain('Texte')
  })

  it('nettoie les styles dangereux', () => {
    const out = sanitizeHtml(
      '<span style="color: red; background-image: url(javascript:alert(1)); font-weight: bold">X</span>',
    )

    expect(out).toContain('color: red')
    expect(out).toContain('font-weight: bold')
    expect(out).not.toContain('url')
  })

  it('conserve les liens sûrs et retire les liens dangereux', () => {
    const out = sanitizeHtml(
      '<a href="{{url}}" target="_blank">Valider</a><a href="javascript:alert(1)">Danger</a>',
    )

    expect(out).toContain('href="{{url}}"')
    expect(out).toContain('rel="noopener noreferrer"')
    expect(out).not.toContain('javascript:')
    expect(out).toContain('Danger')
  })

  it('détecte la présence de balises HTML', () => {
    expect(hasHtmlTags('<p>Bonjour</p>')).toBe(true)
    expect(hasHtmlTags('Bonjour')).toBe(false)
    expect(hasHtmlTags(null)).toBe(false)
  })
})
