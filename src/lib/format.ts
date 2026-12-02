import type {
  CraStatus,
  DayType,
  NoteFraisStatus,
  Role,
  SubscriptionStatus,
  TicketPriority,
  TicketStatus,
  UnavailabilityStatus,
  UnavailabilityType,
} from '../api/types'
import { tr } from '../i18n/translate'

export const MONTHS_FR = [
  'Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin',
  'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre',
]

export const MONTHS_FR_SHORT = [
  'Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin',
  'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc',
]

export const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

export const MONTHS_EN_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
]

export const MONTHS_AR = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو',
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر',
]

export const MONTHS_AR_SHORT = [
  'ينا', 'فبر', 'مار', 'أبر', 'ماي', 'يون',
  'يول', 'أغس', 'سبت', 'أكت', 'نوف', 'ديس',
]

let currentLocale = 'fr-FR'
let currentCurrency = 'EUR'
let currentLanguage: 'fr' | 'en' | 'ar' = 'fr'

export function setFormatCurrency(currency: string | null | undefined): void {
  currentCurrency = currency && currency.trim() ? currency.trim().toUpperCase() : 'EUR'
}

export function getFormatCurrency(): string {
  return currentCurrency
}

export function setFormatLocale(locale: string): void {
  currentLocale = locale || 'fr-FR'
  const lower = locale?.toLowerCase() ?? ''
  currentLanguage = lower.startsWith('en') ? 'en' : lower.startsWith('ar') ? 'ar' : 'fr'
}

export function getFormatLocale(): string {
  return currentLocale
}

function monthsFor(long: boolean): string[] {
  if (currentLanguage === 'en') return long ? MONTHS_EN : MONTHS_EN_SHORT
  if (currentLanguage === 'ar') return long ? MONTHS_AR : MONTHS_AR_SHORT
  return long ? MONTHS_FR : MONTHS_FR_SHORT
}

export function monthLabel(month: number): string {
  return monthsFor(true)[month - 1] ?? String(month)
}

export function monthShort(month: number): string {
  return monthsFor(false)[month - 1] ?? String(month)
}

/** Libellés courts des jours de la semaine (lundi → dimanche) dans la locale active. */
export function weekdayShortLabels(): string[] {
  const formatter = new Intl.DateTimeFormat(currentLocale, { weekday: 'short' })
  const monday = new Date(2024, 0, 1)
  const labels: string[] = []
  for (let i = 0; i < 7; i++) {
    const day = new Date(monday)
    day.setDate(monday.getDate() + i)
    labels.push(formatter.format(day))
  }
  return labels
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  return new Intl.NumberFormat(currentLocale, { numberingSystem: 'latn' }).format(value)
}

export function formatDate(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(currentLocale, { numberingSystem: 'latn' })
}

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString(currentLocale, {
    dateStyle: 'short',
    timeStyle: 'short',
    numberingSystem: 'latn',
  })
}

export function formatMoney(
  value: number | null | undefined,
  currency: string | null | undefined = currentCurrency,
): string {
  if (value === null || value === undefined) return '—'
  if (currency && currency !== 'EUR') {
    if (currentLanguage === 'en') {
      return new Intl.NumberFormat(currentLocale, {
        style: 'currency',
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        numberingSystem: 'latn',
      }).format(value)
    }
    return `${new Intl.NumberFormat(currentLocale, { maximumFractionDigits: 2, numberingSystem: 'latn' }).format(value)} ${currency}`
  }
  return new Intl.NumberFormat(currentLocale, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    numberingSystem: 'latn',
  }).format(value)
}

export function formatSize(bytes: number): string {
  const units = currentLanguage === 'en'
    ? { b: 'B', kb: 'KB', mb: 'MB' }
    : { b: 'o', kb: 'Ko', mb: 'Mo' }
  if (bytes < 1024) return `${bytes} ${units.b}`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ${units.kb}`
  return `${(bytes / (1024 * 1024)).toFixed(1)} ${units.mb}`
}

export function initials(firstName?: string, lastName?: string): string {
  return `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase() || '?'
}

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: 'Administrateur',
  RESPONSIBLE_SOC: 'Responsable société',
  MANAGER: 'Manager',
  CONSULTANT: 'Consultant',
}

export const CRA_STATUS_LABELS: Record<CraStatus, string> = {
  DRAFT: 'Brouillon',
  SUBMITTED: 'Soumis',
  PENDING_SEND: 'En attente d’envoi',
  VALIDATED: 'Validé',
  VALREJ: 'Partiellement validé',
  REJECTED: 'Rejeté',
  CANCELLED: 'Annulé',
}

export const NOTE_FRAIS_STATUS_LABELS: Record<NoteFraisStatus, string> = {
  DRAFT: 'Brouillon',
  SUBMITTED: 'Soumise',
  VALIDATED: 'Validée',
  REJECTED: 'Rejetée',
  PAID: 'Payée',
}

export const UNAVAILABILITY_STATUS_LABELS: Record<UnavailabilityStatus, string> = {
  DRAFT: 'Brouillon',
  SUBMITTED: 'Soumise',
  VALIDATED: 'Validée',
  REJECTED: 'Rejetée',
  CANCELLED: 'Annulée',
}

/** Clés i18n des statuts d'indisponibilité (à passer à `tr`). */
export const UNAVAILABILITY_STATUS_KEYS: Record<UnavailabilityStatus, string> = {
  DRAFT: 'Unavailability.status.DRAFT',
  SUBMITTED: 'Unavailability.status.SUBMITTED',
  VALIDATED: 'Unavailability.status.VALIDATED',
  REJECTED: 'Unavailability.status.REJECTED',
  CANCELLED: 'Unavailability.status.CANCELLED',
}

/** Anciens codes enum encore présents sur des enregistrements historiques. */
export const UNAVAILABILITY_TYPE_LABELS: Record<string, string> = {
  CONGE_PAYE: 'Congé payé',
  CONGE_RTT: 'Congé RTT',
  CONGE_NON_PAYE: 'Congé non payé',
  CONGE_MALADIE: 'Congé maladie',
  CONGE_MATERNITE: 'Congé maternité',
}

/** Libellé affichable d'un type d'indisponibilité (libellé de société ou code historique). */
export function unavailabilityTypeLabel(type: UnavailabilityType | null | undefined): string {
  if (!type) return '—'
  return UNAVAILABILITY_TYPE_LABELS[type] ?? type
}

export const DAY_TYPE_LABELS: Record<DayType, string> = {
  WORKED: 'Travail',
  WEEKEND: 'Week-end',
  PUBLIC_HOLIDAY: 'Jour férié',
  LEAVE: 'Congé',
  SICK_LEAVE: 'Maladie',
  OTHER: 'Autre',
  BEFORE_HIRE: 'Avant embauche',
}

/** Libellé traduit d'un type de jour (la valeur brute reste disponible via {@link DAY_TYPE_LABELS}). */
export function dayTypeLabel(dayType: DayType): string {
  return tr(`DayType.${dayType}`)
}

export const SUBSCRIPTION_STATUS_LABELS: Record<SubscriptionStatus, string> = {
  TRIAL: 'Essai',
  ACTIVE: 'Active',
  SUSPENDED: 'Suspendue',
  EXPIRED: 'Expirée',
  CANCELLED: 'Annulée',
}

export const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  OPEN: 'Ouvert',
  IN_PROGRESS: 'En cours',
  RESOLVED: 'Résolu',
  CLOSED: 'Clos',
}

export const TICKET_PRIORITY_LABELS: Record<TicketPriority, string> = {
  LOW: 'Basse',
  MEDIUM: 'Moyenne',
  HIGH: 'Haute',
  URGENT: 'Urgente',
}

export const DOCUMENT_CATEGORIES = [
  'Contrat',
  'Avenant',
  'Fiche de paie',
  'Attestation',
  'RIB',
  'Identité',
  'Diplôme',
  'Carte vitale',
  'Convention',
  'Autre',
] as const

export const NOTE_FRAIS_CATEGORIES = [
  'Restaurant',
  'Déplacement',
  'Hébergement',
  'Transport',
  'Essence',
  'Péage',
  'Stationnement',
  'Téléphone',
  'Matériel',
  'Autre',
] as const

export function badgeClasses(kind: string): string {
  switch (kind) {
    case 'success':
      return 'bg-green-100 text-green-800'
    case 'warning':
      return 'bg-amber-100 text-amber-800'
    case 'error':
      return 'bg-red-100 text-red-800'
    case 'info':
      return 'bg-sky-100 text-sky-800'
    case 'muted':
      return 'bg-gray-100 text-gray-700'
    default:
      return 'bg-gray-100 text-gray-700'
  }
}

export function statusBadge(status: string): string {
  switch (status) {
    case 'VALIDATED':
    case 'PAID':
    case 'ACTIVE':
    case 'RESOLVED':
      return 'success'
    case 'SUBMITTED':
    case 'PENDING_SEND':
    case 'IN_PROGRESS':
    case 'TRIAL':
      return 'info'
    case 'REJECTED':
    case 'SUSPENDED':
    case 'EXPIRED':
    case 'ERROR':
      return 'error'
    case 'DRAFT':
    case 'OPEN':
      return 'muted'
    case 'WARNING':
      return 'warning'
    case 'VALREJ':
      return 'info'
    case 'CANCELLED':
      return 'warning'
    default:
      return 'muted'
  }
}
