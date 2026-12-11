import { api } from './client'
import type {
  PaymentConfigDto,
  PaymentConfigHistoryDto,
  PaymentConfigRequest,
  PaymentMethod,
  PaymentOptionsDto,
  SubscriptionPaymentResultDto,
} from './types'

export const subscriptionBillingApi = {
  config: () => api.get<PaymentConfigDto>('/subscription-billing/config'),
  paymentOptions: () => api.get<PaymentOptionsDto>('/subscription-billing/payment-options'),
  updateConfig: (request: PaymentConfigRequest) =>
    api.put<PaymentConfigDto>('/subscription-billing/config', request),
  configHistory: () =>
    api.get<PaymentConfigHistoryDto[]>('/subscription-billing/config/history'),
  stripeCheckout: (months: number, socId?: number | null) => {
    const params = new URLSearchParams({ months: String(months) })
    if (socId != null) params.set('socId', String(socId))
    return api.post<{ id: string; url: string }>(`/subscription-billing/stripe/checkout?${params.toString()}`, {})
  },
  setRealPaymentEnabled: (enabled: boolean) =>
    api.post<PaymentConfigDto>(`/subscription-billing/config/real-payment?enabled=${enabled}`, {}),
  setAutoRenew: (socId: number | null | undefined, enabled: boolean) =>
    api.post<{ autoRenew: boolean }>(
      `/subscription-billing/auto-renew?enabled=${enabled}${socId != null ? `&socId=${socId}` : ''}`, {}),
  setTestPanelEnabled: (enabled: boolean) =>
    api.post<{ testPanelEnabled: boolean }>(
      `/subscription-billing/test/panel?enabled=${enabled}`, {}),
  setTestInterval: (interval: string) =>
    api.post<{ stripeTestInterval: string }>(
      `/subscription-billing/test/interval?interval=${encodeURIComponent(interval)}`, {}),
  simulateRenewal: (socId?: number | null) =>
    api.post<SubscriptionPaymentResultDto>(
      `/subscription-billing/test/renewal${socId != null ? `?socId=${socId}` : ''}`, {}),
  deleteSimulatedPayments: (socId?: number | null) =>
    api.delete<{ deleted: number }>(
      `/subscription-billing/payments/simulated${socId != null ? `?socId=${socId}` : ''}`),
  card: (socId?: number | null) =>
    api.get<import('./types').SocPaymentCardDto | null>('/subscription-billing/card', { socId }),
  cards: (socId?: number | null) =>
    api.get<import('./types').SocPaymentCardDto[]>('/subscription-billing/cards', { socId }),
  addCard: (socId: number | null | undefined, request: import('./types').SocPaymentCardRequest) =>
    api.post<import('./types').SocPaymentCardDto>(
      `/subscription-billing/cards${socId != null ? `?socId=${socId}` : ''}`, request),
  updateCard: (socId: number | null | undefined, id: number, request: import('./types').SocPaymentCardRequest) =>
    api.put<import('./types').SocPaymentCardDto>(
      `/subscription-billing/cards/${id}${socId != null ? `?socId=${socId}` : ''}`, request),
  setDefaultCard: (socId: number | null | undefined, id: number) =>
    api.post<import('./types').SocPaymentCardDto>(
      `/subscription-billing/cards/${id}/default${socId != null ? `?socId=${socId}` : ''}`, {}),
  setCardActive: (socId: number | null | undefined, id: number, active: boolean) =>
    api.post<import('./types').SocPaymentCardDto>(
      `/subscription-billing/cards/${id}/active?active=${active}${socId != null ? `&socId=${socId}` : ''}`, {}),
  saveCard: (socId: number | null | undefined, request: import('./types').SocPaymentCardRequest) =>
    api.put<import('./types').SocPaymentCardDto>(
      `/subscription-billing/card${socId != null ? `?socId=${socId}` : ''}`, request),
  overlaps: (socId?: number | null) =>
    api.get<import('./types').OverlapInfoDto>('/subscription-billing/overlaps', { socId }),
  resolveOverlaps: (socId?: number | null) =>
    api.post<import('./types').OverlapInfoDto>(
      `/subscription-billing/overlaps/resolve${socId != null ? `?socId=${socId}` : ''}`, {}),
  pay: (months: number, method: PaymentMethod, socId?: number | null, confirmReplace = false) => {
    const params = new URLSearchParams({ months: String(months), method })
    if (socId != null) params.set('socId', String(socId))
    if (confirmReplace) params.set('confirmReplace', 'true')
    return api.post<SubscriptionPaymentResultDto>(`/subscription-billing/pay?${params.toString()}`, {})
  },
  invoiceUrl: (paymentId: number) => api.blobUrl(`/subscription-billing/payments/${paymentId}/invoice`),
}
