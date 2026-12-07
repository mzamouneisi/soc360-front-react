import { describe, expect, it } from 'vitest'
import { BILLING_STATUS_LABELS, billingStatusBadgeClass } from './billingStatus'

describe('billingStatusBadgeClass', () => {
  it('affiche un devis validé en vert clair', () => {
    expect(billingStatusBadgeClass('VALIDATED')).toContain('bg-green-100')
  })

  it('affiche une facture payée en vert foncé', () => {
    expect(billingStatusBadgeClass('PAID')).toContain('bg-green-600')
    expect(billingStatusBadgeClass('PAID')).toContain('text-white')
  })

  it('affiche un document rejeté en rouge clair', () => {
    expect(billingStatusBadgeClass('REJECTED')).toContain('bg-red-100')
  })

  it('utilise un badge neutre pour les autres statuts', () => {
    expect(billingStatusBadgeClass('DRAFT')).toContain('bg-gray-100')
    expect(billingStatusBadgeClass('SENT')).toContain('bg-sky-100')
    expect(billingStatusBadgeClass('CREDIT_NOTE')).toContain('bg-gray-100')
  })

  it('colore les paiements partiels et les retards', () => {
    expect(billingStatusBadgeClass('PARTIALLY_PAID')).toContain('bg-amber-100')
    expect(billingStatusBadgeClass('OVERDUE')).toContain('bg-red-100')
  })

  it('conserve les libellés français', () => {
    expect(BILLING_STATUS_LABELS.VALIDATED).toBe('Validée')
    expect(BILLING_STATUS_LABELS.PAID).toBe('Payée total')
    expect(BILLING_STATUS_LABELS.PARTIALLY_PAID).toBe('Payée partiel')
    expect(BILLING_STATUS_LABELS.OVERDUE).toBe('Retard')
    expect(BILLING_STATUS_LABELS.CREDIT_NOTE).toBe('Avoir')
    expect(BILLING_STATUS_LABELS.REJECTED).toBe('Rejeté')
  })
})
