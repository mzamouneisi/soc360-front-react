const ALLOWED_TAGS = new Set([
  'B', 'STRONG', 'I', 'EM', 'U', 'S',
  'P', 'DIV', 'SPAN', 'BR',
  'H1', 'H2', 'H3',
  'UL', 'OL', 'LI',
  'FONT', 'A',
])

const ALLOWED_ATTRIBUTES: Record<string, string[]> = {
  FONT: ['color', 'size', 'face'],
  A: ['href', 'title', 'target', 'rel'],
  SPAN: ['style'],
  DIV: ['style'],
  P: ['style'],
  H1: ['style'],
  H2: ['style'],
  H3: ['style'],
}

const ALLOWED_STYLES = new Set([
  'color', 'font-family', 'font-size', 'font-weight', 'font-style', 'text-decoration',
  'margin-bottom',
])

const UNSAFE_STYLE = /(expression|javascript:|@import|url\s*\()/i
const SAFE_LINK = /^(https?:|mailto:|tel:|\/|#|\{\{[^}]+\}\})/i

function sanitizeStyle(style: string): string {
  return style
    .split(';')
    .map((declaration) => declaration.trim())
    .filter(Boolean)
    .filter((declaration) => {
      const separator = declaration.indexOf(':')
      if (separator < 0) return false
      const property = declaration.slice(0, separator).trim().toLowerCase()
      const value = declaration.slice(separator + 1).trim()
      return ALLOWED_STYLES.has(property) && !UNSAFE_STYLE.test(value)
    })
    .join('; ')
}

/**
 * Nettoie le HTML du message enrichi (éditeur de notifications) : seules les balises de mise
 * en forme sont conservées, les scripts, gestionnaires d'événements et styles dangereux sont
 * supprimés.
 */
export function sanitizeHtml(html: string | null | undefined): string {
  if (!html) return ''
  const document = new DOMParser().parseFromString(`<div id="sanitize-root">${html}</div>`, 'text/html')
  const root = document.getElementById('sanitize-root')
  if (!root) return ''

  for (const element of Array.from(root.querySelectorAll('*'))) {
    const tag = element.tagName
    if (!ALLOWED_TAGS.has(tag)) {
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'IFRAME' || tag === 'OBJECT' || tag === 'EMBED') {
        element.remove()
      } else if (element.parentNode) {
        while (element.firstChild) {
          element.parentNode.insertBefore(element.firstChild, element)
        }
        element.remove()
      }
      continue
    }

    const allowed = ALLOWED_ATTRIBUTES[tag] ?? []
    for (const attribute of Array.from(element.attributes)) {
      if (!allowed.includes(attribute.name.toLowerCase())) {
        element.removeAttribute(attribute.name)
      }
    }

    const style = element.getAttribute('style')
    if (style != null) {
      const safe = sanitizeStyle(style)
      if (safe) {
        element.setAttribute('style', safe)
      } else {
        element.removeAttribute('style')
      }
    }

    if (tag === 'A') {
      const href = element.getAttribute('href')
      if (href != null && !SAFE_LINK.test(href.trim())) {
        element.removeAttribute('href')
      }
      const target = element.getAttribute('target')
      if (target != null && target !== '_blank' && target !== '_self') {
        element.removeAttribute('target')
      }
      if (element.getAttribute('target') === '_blank') {
        element.setAttribute('rel', 'noopener noreferrer')
      }
    }
  }

  return root.innerHTML
}

/** Indique si le contenu contient des balises HTML (message enrichi). */
export function hasHtmlTags(value: string | null | undefined): boolean {
  return !!value && /<\/?[a-z][^>]*>/i.test(value)
}
