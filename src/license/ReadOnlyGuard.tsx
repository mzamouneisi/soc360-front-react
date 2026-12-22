import { useEffect } from 'react'
import { useAuth } from '../auth/AuthContext'
import { tr } from '../i18n/translate'
import { dialog } from '../components/dialog'

const ALLOWED = /(close|fermer|cancel|annuler|logout|d[ée]connexion|download|t[ée]l[ée]charger|export|refresh|actualiser|search|rechercher|filtr|previous|next|first|last|premier|dernier|suivant|pr[ée]c[ée]dent|onglet|language|langue|menu|d[ée]tails|voir)/i

export function ReadOnlyGuard() {
  const { user } = useAuth()
  const readOnly = !!user?.licenseReadOnly
  const endDate = user?.licenseAccessEndDate ?? ''

  useEffect(() => {
    if (!readOnly) return
    const block = (event: Event, element: HTMLElement | null) => {
      if (!element) return false
      if (element.closest('[data-readonly-allow]')) return false
      const label = `${element.id} ${element.getAttribute('aria-label') ?? ''} ${element.textContent ?? ''}`
      if (ALLOWED.test(label)) return false
      event.preventDefault()
      event.stopPropagation()
      void dialog.info(tr('License.action.blocked', { date: endDate }))
      return true
    }
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null
      if (!target) return
      if (target.closest('a')) return
      const button = target.closest('button, [role="button"]') as HTMLElement | null
      if (button) block(event, button)
    }
    const onSubmit = (event: SubmitEvent) => {
      const form = event.target as HTMLElement | null
      if (form) block(event, form)
    }
    document.addEventListener('click', onClick, true)
    document.addEventListener('submit', onSubmit, true)
    return () => {
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('submit', onSubmit, true)
    }
  }, [readOnly, endDate])

  return null
}
