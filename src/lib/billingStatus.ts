import type { BillingDocumentStatus } from '../api/types'

/** Libellés français des statuts de devis/facture (workflow). */
export const BILLING_STATUS_LABELS: Record<BillingDocumentStatus, string> = {
  DRAFT: 'Brouillon',
  SENT: 'Envoyé',
  VALIDATED: 'Validée',
  ACCEPTED: 'Accepté',
  REJECTED: 'Rejeté',
  PAID: 'Payée total',
  PARTIALLY_PAID: 'Payée partiel',
  OVERDUE: 'Retard',
  CREDIT_NOTE: 'Avoir',
  CANCELLED: 'Annulée',
}

/**
 * Classes de couleur du statut dans la liste : validé en vert clair, payé en vert foncé,
 * rejeté en rouge clair.
 */
export function billingStatusBadgeClass(status: BillingDocumentStatus): string {
  switch (status) {
    case 'VALIDATED':
      return 'bg-green-100 text-green-800'
    case 'PAID':
      return 'bg-green-600 text-white'
    case 'PARTIALLY_PAID':
      return 'bg-amber-100 text-amber-800'
    case 'OVERDUE':
      return 'bg-red-100 text-red-800'
    case 'CREDIT_NOTE':
      return 'bg-gray-100 text-gray-700'
    case 'REJECTED':
      return 'bg-red-100 text-red-800'
    case 'SENT':
      return 'bg-sky-100 text-sky-800'
    case 'ACCEPTED':
      return 'bg-emerald-100 text-emerald-800'
    case 'CANCELLED':
      return 'bg-gray-100 text-gray-700'
    case 'DRAFT':
    default:
      return 'bg-gray-100 text-gray-700'
  }
}
