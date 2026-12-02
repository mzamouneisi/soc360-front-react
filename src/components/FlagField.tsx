import type { ReactNode } from 'react'

/** Flag seul : ✓ vert si valide, X rouge si invalide, rien si `null` (champ vide). */
export function ValidationFlag({
  id,
  valid,
  title,
  showValid = true,
  kind = 'error',
}: {
  id: string
  valid: boolean | null
  title: string
  /** Afficher le ✓ vert pour un champ valide (par défaut). */
  showValid?: boolean
  /** 'warning' : icône d'avertissement jaune au lieu du X rouge. */
  kind?: 'error' | 'warning'
}) {
  if (valid == null) return null
  if (valid) {
    return showValid ? (
      <span id={`${id}.valid`} className="font-bold text-green-600" title={title}>✓</span>
    ) : null
  }
  if (kind === 'warning') {
    return <span id={`${id}.warning`} className="font-bold text-amber-500" title={title}>⚠</span>
  }
  return <span id={`${id}.invalid`} className="font-bold text-red-600" title={title}>X</span>
}

/**
 * Champ avec un flag de validation : ✓ vert si valide, X rouge si invalide.
 * `valid = null` (champ vide) n'affiche aucun flag.
 * Le libellé et les flags reçoivent des ids HTML (`id`, `id.valid`, `id.invalid`).
 */
export function FlagField({
  id,
  label,
  valid,
  kind = 'error',
  children,
}: {
  id: string
  label: string
  valid: boolean | null
  kind?: 'error' | 'warning'
  children: ReactNode
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center gap-2">
        <label id={id} className="block text-sm font-medium text-gray-700">{label}</label>
        <ValidationFlag id={id} valid={valid} title={label} kind={kind} />
      </div>
      {children}
    </div>
  )
}
