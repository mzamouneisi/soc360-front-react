import { useEffect, useRef } from 'react'
import { useI18n } from '../i18n'

const COLORS = ['#111827', '#dc2626', '#2563eb', '#16a34a', '#d97706', '#7c3aed']

/**
 * Éditeur de texte riche unique (contentEditable) pour tous les mails et notifications.
 * La valeur échangée est du HTML ; elle doit être nettoyée avec `sanitizeHtml` avant envoi.
 * Toute correction de l'éditeur (couleur, sélection, styles…) s'applique ainsi partout.
 */
export function RichTextArea({
  id,
  value,
  onChange,
  disabled = false,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  disabled?: boolean
}) {
  const { t } = useI18n()
  const editorRef = useRef<HTMLDivElement>(null)
  const savedRange = useRef<Range | null>(null)

  useEffect(() => {
    const editor = editorRef.current
    if (editor && editor.innerHTML !== value) {
      editor.innerHTML = value
    }
  }, [value])

  function saveSelection() {
    const selection = window.getSelection()
    const editor = editorRef.current
    if (!selection || selection.rangeCount === 0 || !editor) return
    const range = selection.getRangeAt(0)
    if (editor.contains(range.commonAncestorContainer)) {
      savedRange.current = range.cloneRange()
    }
  }

  function restoreSelection() {
    const selection = window.getSelection()
    if (!selection || !savedRange.current) return
    selection.removeAllRanges()
    selection.addRange(savedRange.current)
  }

  function emitChange() {
    onChange(editorRef.current?.innerHTML ?? '')
  }

  function run(command: string, argument?: string) {
    if (disabled) return
    const editor = editorRef.current
    if (!editor) return
    editor.focus()
    restoreSelection()
    document.execCommand(command, false, argument)
    saveSelection()
    emitChange()
  }

  /** Bloc (paragraphe, div, titre, item de liste...) contenant le nœud. */
  function closestBlock(node: Node | null): HTMLElement | null {
    let current: Node | null = node
    const editor = editorRef.current
    while (current && current !== editor) {
      if (current instanceof HTMLElement && /^(P|DIV|H1|H2|H3|LI|BLOCKQUOTE)$/.test(current.tagName)) {
        return current
      }
      current = current.parentNode
    }
    return null
  }

  /**
   * Applique le style « Titre » à la sélection :
   * font-size 24px, gras, couleur #333, marge basse 16px.
   */
  function applyTitle() {
    if (disabled) return
    const editor = editorRef.current
    if (!editor) return
    editor.focus()
    restoreSelection()
    const selection = window.getSelection()
    if (!selection || selection.rangeCount === 0) return
    const range = selection.getRangeAt(0)
    if (range.collapsed) return

    const block = closestBlock(range.commonAncestorContainer) ?? closestBlock(range.startContainer)
    if (block && block !== editor) {
      block.style.fontSize = '24px'
      block.style.fontWeight = 'bold'
      block.style.color = '#333'
      block.style.marginBottom = '16px'
    } else {
      const wrapper = document.createElement('div')
      wrapper.style.fontSize = '24px'
      wrapper.style.fontWeight = 'bold'
      wrapper.style.color = '#333'
      wrapper.style.marginBottom = '16px'
      try {
        range.surroundContents(wrapper)
      } catch {
        document.execCommand('bold')
      }
    }
    saveSelection()
    emitChange()
  }

  /**
   * Applique une couleur à la sélection. `surroundContents` est plus fiable que
   * `execCommand('foreColor')` selon les navigateurs ; on l'utilise en priorité, avec
   * `execCommand` en secours pour les sélections couvrant plusieurs éléments.
   */
  function applyColor(color: string) {
    if (disabled) return
    const editor = editorRef.current
    if (!editor) return
    editor.focus()
    restoreSelection()
    const selection = window.getSelection()
    if (!selection || selection.rangeCount === 0 || selection.isCollapsed) {
      document.execCommand('foreColor', false, color)
      emitChange()
      return
    }
    const range = selection.getRangeAt(0)
    const span = document.createElement('span')
    span.style.color = color
    try {
      range.surroundContents(span)
    } catch {
      document.execCommand('foreColor', false, color)
    }
    saveSelection()
    emitChange()
  }

  const toolbarButton =
    'inline-flex h-8 min-w-8 items-center justify-center rounded border border-gray-300 bg-white px-2 text-xs font-semibold text-gray-700 transition hover:bg-gray-100 disabled:cursor-not-allowed disabled:opacity-50'

  return (
    <div className="overflow-hidden rounded-lg border border-gray-300 bg-white">
      <div
        id={`${id}.toolbar`}
        className="flex flex-wrap items-center gap-1 border-b border-gray-200 bg-gray-50 p-1"
      >
        <button
          type="button"
          id={`${id}.title`}
          title={t('NotificationSettings.editor.title')}
          className={toolbarButton}
          disabled={disabled}
          onMouseDown={(event) => { saveSelection(); event.preventDefault() }}
          onClick={applyTitle}
        >
          {t('NotificationSettings.editor.titleShort')}
        </button>
        <button
          type="button"
          id={`${id}.bold`}
          title={t('NotificationSettings.editor.bold')}
          className={toolbarButton}
          disabled={disabled}
          onMouseDown={(event) => { saveSelection(); event.preventDefault() }}
          onClick={() => run('bold')}
        >
          <span className="font-bold">B</span>
        </button>
        <button
          type="button"
          id={`${id}.italic`}
          title={t('NotificationSettings.editor.italic')}
          className={`${toolbarButton} italic`}
          disabled={disabled}
          onMouseDown={(event) => { saveSelection(); event.preventDefault() }}
          onClick={() => run('italic')}
        >
          I
        </button>
        <button
          type="button"
          id={`${id}.underline`}
          title={t('NotificationSettings.editor.underline')}
          className={`${toolbarButton} underline`}
          disabled={disabled}
          onMouseDown={(event) => { saveSelection(); event.preventDefault() }}
          onClick={() => run('underline')}
        >
          U
        </button>
        <button
          type="button"
          id={`${id}.list`}
          title={t('NotificationSettings.editor.list')}
          className={toolbarButton}
          disabled={disabled}
          onMouseDown={(event) => { saveSelection(); event.preventDefault() }}
          onClick={() => run('insertUnorderedList')}
        >
          •
        </button>
        <select
          id={`${id}.font`}
          aria-label={t('NotificationSettings.editor.font')}
          className="h-8 rounded border border-gray-300 bg-white px-1 text-xs text-gray-700 disabled:opacity-50"
          disabled={disabled}
          defaultValue=""
          onMouseDown={saveSelection}
          onChange={(event) => {
            if (event.target.value) run('fontName', event.target.value)
            event.target.value = ''
          }}
        >
          <option value="">{t('NotificationSettings.editor.font')}</option>
          <option value="Arial, sans-serif">Arial</option>
          <option value="Georgia, serif">Georgia</option>
          <option value="'Courier New', monospace">Courier New</option>
        </select>
        <select
          id={`${id}.fontSize`}
          aria-label={t('NotificationSettings.editor.fontSize')}
          className="h-8 rounded border border-gray-300 bg-white px-1 text-xs text-gray-700 disabled:opacity-50"
          disabled={disabled}
          defaultValue=""
          onMouseDown={saveSelection}
          onChange={(event) => {
            if (event.target.value) run('fontSize', event.target.value)
            event.target.value = ''
          }}
        >
          <option value="">{t('NotificationSettings.editor.fontSize')}</option>
          <option value="2">{t('NotificationSettings.editor.sizeSmall')}</option>
          <option value="3">{t('NotificationSettings.editor.sizeNormal')}</option>
          <option value="5">{t('NotificationSettings.editor.sizeLarge')}</option>
          <option value="6">{t('NotificationSettings.editor.sizeHuge')}</option>
        </select>
        <div
          id={`${id}.colors`}
          className="inline-flex items-center gap-1 rounded border border-gray-300 bg-white px-2 py-1"
          title={t('NotificationSettings.editor.color')}
        >
          <span id={`${id}.color.label`} className="text-xs text-gray-700">
            {t('NotificationSettings.editor.color')}
          </span>
          {COLORS.map((color) => (
            <button
              key={color}
              type="button"
              id={`${id}.color.${color.slice(1)}`}
              title={`${t('NotificationSettings.editor.color')} ${color}`}
              aria-label={`${t('NotificationSettings.editor.color')} ${color}`}
              disabled={disabled}
              className="h-5 w-5 rounded border border-gray-300 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ backgroundColor: color }}
              onMouseDown={(event) => { saveSelection(); event.preventDefault() }}
              onClick={() => applyColor(color)}
            />
          ))}
          <input
            id={`${id}.color`}
            type="color"
            defaultValue="#111827"
            disabled={disabled}
            className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0 disabled:opacity-50"
            title={t('NotificationSettings.editor.color')}
            onMouseDown={saveSelection}
            onChange={(event) => applyColor(event.target.value)}
          />
        </div>
      </div>
      <div
        id={`${id}.input`}
        ref={editorRef}
        contentEditable={!disabled}
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label={t('NotificationSettings.message')}
        onInput={emitChange}
        onBlur={emitChange}
        onKeyUp={saveSelection}
        onMouseUp={saveSelection}
        className="min-h-32 px-3 py-2 text-sm text-gray-900 outline-none whitespace-pre-wrap focus:ring-2 focus:ring-brand-500/20"
      />
    </div>
  )
}
