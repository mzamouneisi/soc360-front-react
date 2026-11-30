import { tr } from '../i18n/translate'
import type {
  ButtonHTMLAttributes,
  ChangeEvent,
  CSSProperties,
  InputHTMLAttributes,
  MouseEventHandler,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { useI18n } from '../i18n'
import { getFormatLocale } from '../lib/format'
import { DateField } from './DateField'
import { Icon, type IconName } from './icons'

export function Spinner({ className = '' }: { className?: string }) {
  return (
    <span
      className={`inline-block h-5 w-5 animate-spin rounded-full border-2 border-brand-500 border-t-transparent ${className}`}
      aria-hidden="true"
    />
  )
}

export function FullPageSpinner() {
  const { t } = useI18n()
  return (
    <div className="flex h-full items-center justify-center bg-gray-50">
      <div className="flex flex-col items-center gap-3">
        <Spinner className="h-8 w-8" />
        <p id="common.loading" className="text-sm text-gray-500">{t('common.loading')}</p>
      </div>
    </div>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = '', type, lang, ...rest } = props
  // Tous les champs date passent par le sélecteur localisé react-datepicker.
  if (type === 'date') {
    return (
      <DateField
        value={rest.value == null ? '' : String(rest.value)}
        onChange={(value) =>
          rest.onChange?.({ target: { value } } as unknown as ChangeEvent<HTMLInputElement>)
        }
        minDate={rest.min == null ? undefined : String(rest.min)}
        maxDate={rest.max == null ? undefined : String(rest.max)}
        id={rest.id}
        title={rest.title}
        placeholder={rest.placeholder}
        className={className}
        disabled={rest.disabled}
      />
    )
  }
  // Les sélecteurs natifs de mois suivent l'attribut lang : localisation à la volée.
  const locale = type === 'month' ? getFormatLocale() : undefined
  return (
    <input
      type={type}
      lang={lang ?? locale}
      className={`w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-gray-100 ${className}`}
      {...rest}
    />
  )
}

let monthInputSupported: boolean | null = null

function supportsMonthInput(): boolean {
  if (monthInputSupported === null) {
    const probe = document.createElement('input')
    probe.setAttribute('type', 'month')
    monthInputSupported = probe.type === 'month'
  }
  return monthInputSupported
}

export function MonthInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = '', ...rest } = props
  if (supportsMonthInput()) {
    return <Input type="month" className={className} {...rest} />
  }
  return (
    <Input
      type="text"
      inputMode="numeric"
      placeholder={tr('ui.aaaa.mm')}
      pattern="\d{4}-\d{2}"
      className={className}
      {...rest}
    />
  )
}

function labelLength(children: ReactNode): number {
  if (typeof children === 'string' || typeof children === 'number') {
    return String(children).trim().length
  }
  if (Array.isArray(children)) {
    return children.reduce<number>((total, child) => total + labelLength(child), 0)
  }
  return 0
}

export function Button({
  className = '',
  variant = 'primary',
  size = 'auto',
  children,
  disabled,
  style,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'yellow' | 'green' | 'danger' | 'neutral' | 'disable'
  size?: 'auto' | 'sm' | 'lg'
}) {
  const variants = {
    primary: 'text-white hover:brightness-95',
    yellow: 'bg-yellow-500 text-white hover:bg-yellow-600',
    green: 'bg-green-600 text-white hover:bg-green-700',
    danger: 'text-white hover:brightness-95',
    disable: 'text-white hover:brightness-95',
    neutral: 'border border-gray-300 hover:brightness-95',
  }
  const resolved: 'sm' | 'lg' =
    size === 'auto' ? (labelLength(children) > 12 ? 'lg' : 'sm') : size
  const background =
    variant === 'primary'
      ? { backgroundColor: 'var(--btn-save-color)' }
      : variant === 'danger'
        ? { backgroundColor: 'var(--btn-delete-color)' }
        : variant === 'disable'
          ? { backgroundColor: 'var(--btn-disable-color)', color: 'var(--btn-disable-text-color)' }
          : variant === 'neutral'
            ? { backgroundColor: 'var(--btn-cancel-color)', color: 'var(--btn-cancel-text-color)' }
            : {}
  return (
    <button
      className={`inline-flex w-auto items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-brand-500/40 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      style={{ minWidth: `var(--btn-${resolved === 'lg' ? 'large' : 'small'}-width)`, ...background, ...style }}
      disabled={disabled}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Alert({
  variant = 'error',
  id,
  children,
}: {
  variant?: 'error' | 'success' | 'info'
  id?: string
  children: ReactNode
}) {
  const styles = {
    error: 'border-red-200 bg-red-50 text-red-800',
    success: 'border-green-200 bg-green-50 text-green-800',
    info: 'border-brand-200 bg-brand-50 text-brand-800',
  }
  return (
    <div
      id={id}
      className={`rounded-lg border px-3 py-2 text-sm ${styles[variant]}`}
      role={variant === 'error' ? 'alert' : 'status'}
    >
      {children}
    </div>
  )
}

export function Card({
  className = '',
  id,
  style,
  onClick,
  children,
}: {
  className?: string
  id?: string
  style?: CSSProperties
  onClick?: MouseEventHandler<HTMLDivElement>
  children: ReactNode
}) {
  return (
    <div
      id={id}
      className={`rounded-xl border border-gray-200 bg-white shadow-sm ${className}`}
      style={style}
      onClick={onClick}
    >
      {children}
    </div>
  )
}

export function Field({
  label,
  id,
  error,
  required = false,
  flag,
  className = '',
  children,
}: {
  label: string
  id?: string
  error?: string
  /** Champ obligatoire : étoile rouge à côté du libellé. */
  required?: boolean
  /** Flag de validation affiché à droite du libellé (✓/X). */
  flag?: ReactNode
  className?: string
  children: ReactNode
}) {
  // Un libellé traduit (ou une surcharge société) peut déjà contenir une étoile :
  // le champ obligatoire n'en affiche qu'une seule, la rouge ajoutée ici.
  const displayLabel = required ? label.replace(/\s*\*+\s*$/, '') : label
  return (
    <div className={`space-y-1 ${className}`}>
      <label id={id} className="block text-sm font-medium text-gray-700">
        {displayLabel}
        {required && (
          <span id={id ? `${id}.required` : undefined} className="ml-1 font-bold text-red-600" title="Champ obligatoire">*</span>
        )}
        {flag}
      </label>
      {children}
      {error && <p id={id ? `${id}.error` : undefined} className="text-xs text-red-600">{error}</p>}
    </div>
  )
}

export function Select({
  className = '',
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={`w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-gray-100 ${className}`}
      {...rest}
    >
      {children}
    </select>
  )
}

export function Textarea({
  className = '',
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={`w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 placeholder-gray-400 outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 disabled:cursor-not-allowed disabled:bg-gray-100 ${className}`}
      {...rest}
    />
  )
}

export function InlineButton({
  className = '',
  variant = 'neutral',
  children,
  style,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'neutral' | 'danger' | 'primary' | 'soft' | 'history' | 'ok' | 'new' | 'disable' }) {
  const variants = {
    neutral: 'border border-gray-300 hover:brightness-95',
    danger: 'border border-transparent text-white hover:brightness-95',
    disable: 'border border-transparent text-white hover:brightness-95',
    primary: 'border border-transparent text-white hover:brightness-95',
    soft: 'border hover:brightness-95',
    history: 'border hover:brightness-95',
    ok: 'border border-transparent hover:brightness-95',
    new: 'border border-transparent hover:brightness-95',
  }
  const background =
    variant === 'primary'
      ? { backgroundColor: 'var(--btn-save-color)' }
      : variant === 'danger'
        ? { backgroundColor: 'var(--btn-delete-color)' }
        : variant === 'disable'
          ? { backgroundColor: 'var(--btn-disable-color)', color: 'var(--btn-disable-text-color)' }
          : variant === 'neutral'
            ? { backgroundColor: 'var(--btn-cancel-color)', color: 'var(--btn-cancel-text-color)' }
          : variant === 'ok'
            ? { backgroundColor: 'var(--btn-ok-color)', color: 'var(--btn-ok-text-color)' }
            : variant === 'new'
              ? { backgroundColor: 'var(--btn-new-color)', color: 'var(--btn-new-text-color)' }
              : {}
  const soft =
    variant === 'soft'
      ? {
          color: 'var(--btn-submit-text-color)',
          borderColor: 'var(--btn-submit-color)',
          backgroundColor: 'var(--btn-submit-color)',
        }
      : variant === 'history'
        ? {
            color: 'var(--btn-history-text-color)',
            borderColor: 'var(--btn-history-color)',
            backgroundColor: 'var(--btn-history-color)',
          }
        : {}
  return (
    <button
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      style={{ minWidth: 'var(--btn-small-width)', ...background, ...soft, ...style }}
      {...rest}
    >
      {children}
    </button>
  )
}

export function RefreshButton({
  onClick,
  className = '',
  label,
  variant = 'primary',
  disabled = false,
  id = 'common.reload',
}: {
  onClick: () => void
  className?: string
  label?: string
  variant?: 'neutral' | 'primary' | 'danger'
  disabled?: boolean
  id?: string
}) {
  const { t } = useI18n()
  return (
    <InlineButton
      id={id}
      onClick={onClick}
      title={t('common.reload')}
      aria-label={t('common.reload')}
      className={className}
      variant={variant}
      disabled={disabled}
    >
      <Icon name="refresh" />
      {label}
    </InlineButton>
  )
}

export function IconButton({
  icon,
  label,
  variant = 'neutral',
  className = '',
  loading = false,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  icon: IconName
  label: string
  variant?: 'neutral' | 'danger' | 'primary' | 'soft' | 'history' | 'ok' | 'new' | 'disable'
  loading?: boolean
}) {
  return (
    <InlineButton
      variant={variant}
      className={className}
      title={label}
      aria-label={label}
      {...rest}
    >
      {loading ? <Spinner className="border-white border-t-transparent" /> : <Icon name={icon} />}
    </InlineButton>
  )
}
