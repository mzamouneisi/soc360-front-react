import { tr } from '../i18n/translate'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { useSoc } from '../soc/SocContext'
import { socsApi } from '../api/socs'
import { projectsApi } from '../api/projects'
import { crasApi } from '../api/cras'
import { subscriptionBillingApi } from '../api/subscriptionBilling'
import { socExpiredAccessApi } from '../api/license'
import { ApiError } from '../api/client'
import { useAsync } from '../lib/useAsync'
import { formatExpiryInput, isCardNumberValid } from '../lib/cardValidation'
import { useDynamicTranslate } from '../lib/useDynamicTranslate'
import { Button, Card, IconButton, InlineButton, Input, RefreshButton, Select, Spinner } from '../components/ui'
import { Badge, ErrorBlock, LoadingBlock, Modal, PageHeader, Pagination } from '../components/data'
import { dialog } from '../components/dialog'
import {
  SUBSCRIPTION_STATUS_LABELS,
  formatDate,
  formatMoney,
  monthLabel,
  monthShort,
  statusBadge,
} from '../lib/format'
import type { PaymentMethod, SocDto, SubscriptionDto } from '../api/types'

function trialDurationDays(start?: string | null, end?: string | null): number | null {
  if (!start || !end) return null
  const startMs = new Date(`${start}T00:00:00Z`).getTime()
  const endMs = new Date(`${end}T00:00:00Z`).getTime()
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return null
  return Math.max(1, Math.round((endMs - startMs) / 86400000))
}

interface BillingPeriod {
  key: string
  kind: 'TRIAL' | 'PAID'
  startDate: string
  endDate: string
  amount?: number
  periodMonths?: number
  simulated?: boolean
}

function addMonthsIso(date: string, months: number): string {
  if (!date) return ''
  const d = new Date(`${date}T00:00:00Z`)
  if (Number.isNaN(d.getTime())) return ''
  d.setUTCMonth(d.getUTCMonth() + months)
  return d.toISOString().slice(0, 10)
}

function buildBillingPeriods(subscriptions: SubscriptionDto[], payments: { id: number; amount: number; paymentDate: string; periodMonths?: number | null; simulated: boolean; subscriptionId?: number | null }[]): BillingPeriod[] {
  const result: BillingPeriod[] = []
  const subs = [...subscriptions].sort((a, b) => a.startDate.localeCompare(b.startDate))
  for (const sub of subs) {
    if (sub.trialEndDate) {
      result.push({ key: `trial-${sub.id}`, kind: 'TRIAL', startDate: sub.startDate, endDate: sub.trialEndDate })
    }
    const subPayments = payments
      .filter((p) => p.subscriptionId === sub.id || (p.subscriptionId == null && subs.length === 1))
      .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate))
    if (subPayments.length > 0) {
      let cursor = sub.subscriptionStartDate ?? sub.startDate
      subPayments.forEach((payment, index) => {
        const months = payment.periodMonths ?? sub.renewalMonths ?? 1
        const start = index === 0 && sub.subscriptionStartDate ? sub.subscriptionStartDate : cursor
        let end = addMonthsIso(start, months)
        if (index === subPayments.length - 1 && sub.endDate) end = sub.endDate
        result.push({ key: `paid-${sub.id}-${payment.id}`, kind: 'PAID', startDate: start, endDate: end, amount: payment.amount, periodMonths: months, simulated: payment.simulated })
        cursor = end
      })
    } else if (sub.subscriptionStartDate || (sub.status !== 'TRIAL' && sub.endDate)) {
      result.push({ key: `paid-${sub.id}`, kind: 'PAID', startDate: sub.subscriptionStartDate ?? sub.startDate, endDate: sub.endDate ?? '', amount: sub.monthlyPrice, periodMonths: sub.renewalMonths ?? 1 })
    }
  }
  return result.sort((a, b) => b.startDate.localeCompare(a.startDate))
}

export function Facturation() {
  const { user } = useAuth()
  const { selectedSocId, socs: userSocs, selectSoc } = useSoc()
  const dt = useDynamicTranslate()
  const isAdmin = user?.role === 'ADMIN'
  const now = new Date()
  const [year, setYear] = useState(now.getFullYear())
  const [month, setMonth] = useState(now.getMonth() + 1)
  const [exporting, setExporting] = useState<null | 'csv' | 'pdf'>(null)
  const [months, setMonths] = useState(1)
  const [paying, setPaying] = useState<PaymentMethod | null>(null)
  const [paymentsPage, setPaymentsPage] = useState(0)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyPage, setHistoryPage] = useState(0)
  const overlapPrompted = useRef<number | null>(null)
  const autoRefreshRef = useRef<number | null>(null)

  const { data: socs } = useAsync(() => (isAdmin ? socsApi.findAll() : Promise.resolve([])), [isAdmin])
  const [selectedSoc, setSelectedSoc] = useState<number | null>(user?.socId ?? null)

  const socId = isAdmin ? selectedSoc : selectedSocId ?? user?.socId ?? null

  const { data: detail, loading: detailLoading, error: detailError, reload } = useAsync(
    () => (socId ? socsApi.getById(socId) : Promise.resolve(null)),
    [socId],
  )

  const { data: paymentConfig, reload: reloadPaymentConfig } = useAsync(() => subscriptionBillingApi.paymentOptions(), [])
  const { data: companyCards, reload: reloadCards } = useAsync(
    () => (socId ? subscriptionBillingApi.cards(socId) : Promise.resolve([])),
    [socId],
  )
  const [cardForm, setCardForm] = useState({ holder: '', number: '', expiry: '', cvc: '' })
  const [savingCard, setSavingCard] = useState(false)
  const [cardError, setCardError] = useState<string | null>(null)
  const [editingCardId, setEditingCardId] = useState<number | null>(null)
  const [cardFormOpen, setCardFormOpen] = useState(false)
  const [togglingPayment, setTogglingPayment] = useState(false)
  const [togglingAutoRenew, setTogglingAutoRenew] = useState(false)
  const [savingTestInterval, setSavingTestInterval] = useState(false)
  const [simulatingRenewal, setSimulatingRenewal] = useState(false)
  const [autoRefreshing, setAutoRefreshing] = useState(false)
  const [deletingSimulated, setDeletingSimulated] = useState(false)
  const { data: overlaps, reload: reloadOverlaps } = useAsync(
    () => (socId ? subscriptionBillingApi.overlaps(socId) : Promise.resolve(null)),
    [socId],
  )
  const { data: expiredAccess } = useAsync(
    () => (socId ? socExpiredAccessApi.get(socId) : Promise.resolve(null)),
    [socId],
  )

  const { data: projects } = useAsync(
    () => (socId ? projectsApi.findAll({ socId }) : Promise.resolve([])),
    [socId],
  )

  const { data: monthCras } = useAsync(
    () => (socId ? crasApi.findByMonth(year, month, socId) : Promise.resolve([])),
    [socId, year, month],
  )

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const stripeStatus = params.get('stripe')
    if (!stripeStatus) return
    window.history.replaceState({}, '', window.location.pathname)
    if (stripeStatus === 'success') {
      void dialog.success(tr('Facturation.stripe.succes'))
    } else if (stripeStatus === 'cancel') {
      void dialog.info(tr('Facturation.stripe.annule'))
    }
    reload()
  }, [reload])

  useEffect(() => {
    setCardForm((current) => ({
      ...current,
      holder: current.holder || companyCards?.find((card) => card.defaultCard)?.holder
        || companyCards?.[0]?.holder
        || [user?.firstName, user?.lastName].filter(Boolean).join(' '),
    }))
  }, [companyCards, user?.firstName, user?.lastName])

  useEffect(() => {
    if (!socId || !overlaps?.hasOverlaps || overlapPrompted.current === socId) {
      return
    }
    overlapPrompted.current = socId
    void (async () => {
      const confirmed = await dialog.confirm(tr('Facturation.chevauchement.confirm'), {
        variant: 'warning',
        danger: true,
      })
      if (!confirmed) return
      try {
        await subscriptionBillingApi.resolveOverlaps(socId)
        reload()
        reloadOverlaps()
      } catch (err) {
        void dialog.error(err instanceof ApiError ? err.message : tr('Facturation.chevauchement.impossible'))
      }
    })()
  }, [socId, overlaps, reload, reloadOverlaps])

  useEffect(() => () => {
    if (autoRefreshRef.current != null) window.clearInterval(autoRefreshRef.current)
  }, [])

  if (!user) return null

  const activeProjects = (projects ?? []).filter((p) => p.active)
  const monthlyRevenue = activeProjects.reduce((sum, p) => sum + (p.dailyRate ?? 0) * 21, 0)
  const validatedCras = (monthCras ?? []).filter((c) => c.status === 'VALIDATED')
  const validatedHours = validatedCras.reduce((sum, c) => sum + c.totalHours, 0)
  const subscription = detail?.subscriptions?.[0]
  const trialDays = trialDurationDays(subscription?.startDate, subscription?.trialEndDate)
  const latestPayment = detail?.payments?.[0] ?? null
  const payPeriodMonths = latestPayment?.periodMonths ?? subscription?.renewalMonths ?? 1
  const payPeriodLabel = payPeriodMonths === 1
    ? tr('Facturation.mois1')
    : payPeriodMonths === 3
      ? tr('Facturation.mois3')
      : payPeriodMonths === 6
        ? tr('Facturation.mois6')
        : payPeriodMonths === 12
          ? tr('Facturation.mois12')
          : `${payPeriodMonths} ${tr('Facturation.mois')}`
  const payAmount = latestPayment?.amount ?? subscription?.monthlyPrice ?? 0
  const payStart = subscription?.subscriptionStartDate ?? latestPayment?.paymentDate ?? subscription?.startDate ?? ''
  const payEnd = subscription?.endDate ?? ''
  const trialNotCounted = paymentConfig?.trialEnabled === false
  const billingDisabled = paymentConfig?.billingEnabled === false
  const freeUnlimited = billingDisabled || trialNotCounted
  const paymentRows = detail?.payments ?? []
  const totalPaid = paymentRows.reduce((sum, p) => sum + p.amount, 0)
  const paymentsPageSize = user?.pageSize ?? 5
  const paymentsTotalPages = Math.max(1, Math.ceil(paymentRows.length / paymentsPageSize))
  const historyPeriods = buildBillingPeriods(detail?.subscriptions ?? [], detail?.payments ?? [])
  const historyPageSize = 5
  const historyTotalPages = Math.max(1, Math.ceil(historyPeriods.length / historyPageSize))
  const historySafePage = Math.min(historyPage, historyTotalPages - 1)
  const visibleHistory = historyPeriods.slice(historySafePage * historyPageSize, historySafePage * historyPageSize + historyPageSize)
  const paymentsSafePage = Math.min(paymentsPage, paymentsTotalPages - 1)
  const visiblePayments = paymentRows.slice(
    paymentsSafePage * paymentsPageSize,
    paymentsSafePage * paymentsPageSize + paymentsPageSize,
  )

  async function deleteSimulatedPayments() {
    if (!socId) return
    if (!(await dialog.confirm(tr('Facturation.paiements.simules.confirm')))) return
    setDeletingSimulated(true)
    try {
      await subscriptionBillingApi.deleteSimulatedPayments(socId)
      setPaymentsPage(0)
      reload()
      void dialog.success(tr('Facturation.paiements.simules.supprimes'))
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setDeletingSimulated(false)
    }
  }

  async function toggleRealPayment() {
    if (!paymentConfig) return
    setTogglingPayment(true)
    try {
      const enabled = !paymentConfig.realPaymentEnabled
      await subscriptionBillingApi.setRealPaymentEnabled(enabled)
      reloadPaymentConfig()
      void dialog.success(enabled
        ? tr('Facturation.paiement.reel.actif')
        : tr('Facturation.paiement.reel.inactif'))
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('Facturation.paiement.reel.erreur'))
    } finally {
      setTogglingPayment(false)
    }
  }

  function stopAutoRefresh() {
    if (autoRefreshRef.current != null) {
      window.clearInterval(autoRefreshRef.current)
      autoRefreshRef.current = null
    }
    setAutoRefreshing(false)
  }

  function startAutoRefresh() {
    if (autoRefreshRef.current != null) window.clearInterval(autoRefreshRef.current)
    autoRefreshRef.current = window.setInterval(() => reload(), 60000)
    setAutoRefreshing(true)
  }

  async function toggleAutoRenew(enabled: boolean) {
    if (!socId) return
    setTogglingAutoRenew(true)
    try {
      await subscriptionBillingApi.setAutoRenew(socId, enabled)
      if (!enabled) stopAutoRefresh()
      reload()
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setTogglingAutoRenew(false)
    }
  }

  async function changeTestInterval(interval: string) {
    setSavingTestInterval(true)
    try {
      await subscriptionBillingApi.setTestInterval(interval)
      reloadPaymentConfig()
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setSavingTestInterval(false)
    }
  }

  async function simulateRenewal() {
    if (!socId) return
    setSimulatingRenewal(true)
    try {
      const result = await subscriptionBillingApi.simulateRenewal(socId)
      reload()
      startAutoRefresh()
      void dialog.success(`${tr('Facturation.testPanel.simulated')} ${result.invoiceNumber}`)
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setSimulatingRenewal(false)
    }
  }

  async function disableTestPanel() {
    try {
      await subscriptionBillingApi.setTestPanelEnabled(false)
      reloadPaymentConfig()
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  async function makeDefaultCard(id: number) {
    if (!socId) return
    try {
      await subscriptionBillingApi.setDefaultCard(socId, id)
      reloadCards()
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  async function toggleCardActive(id: number, active: boolean) {
    if (!socId) return
    try {
      await subscriptionBillingApi.setCardActive(socId, id, !active)
      reloadCards()
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  function openCreateCard() {
    setEditingCardId(null)
    setCardForm({
      holder: companyCards?.find((card) => card.defaultCard)?.holder
        || companyCards?.[0]?.holder
        || [user?.firstName, user?.lastName].filter(Boolean).join(' '),
      number: '',
      expiry: '',
      cvc: '',
    })
    setCardError(null)
    setCardFormOpen(true)
  }

  function startEditCard(card: { id: number; holder: string; expiryMonth: number; expiryYear: number }) {
    setEditingCardId(card.id)
    setCardForm({
      holder: card.holder,
      number: '',
      expiry: `${card.expiryMonth}/${card.expiryYear}`,
      cvc: '',
    })
    setCardError(null)
    setCardFormOpen(true)
  }

  function cancelEditCard() {
    setEditingCardId(null)
    setCardForm({ holder: '', number: '', expiry: '', cvc: '' })
    setCardError(null)
    setCardFormOpen(false)
  }

  async function saveCard(event: FormEvent) {
    event.preventDefault()
    if (!socId) return
    const [monthValue, yearValue] = cardForm.expiry.split('/')
    const expiryMonth = Number(monthValue)
    const expiryYear = Number(yearValue)
    const now = new Date()
    const expiryInPast = Number.isInteger(expiryYear) && Number.isInteger(expiryMonth)
      && (expiryYear < now.getFullYear()
        || (expiryYear === now.getFullYear() && expiryMonth < now.getMonth() + 1))
    if (!cardForm.holder.trim()
        || !isCardNumberValid(cardForm.number)
        || !Number.isInteger(expiryMonth) || expiryMonth < 1 || expiryMonth > 12
        || !Number.isInteger(expiryYear) || String(expiryYear).length !== 4
        || expiryInPast || !/^\d{3,4}$/.test(cardForm.cvc.trim())) {
      setCardError(tr('Facturation.carte.invalide'))
      return
    }
    setSavingCard(true)
    setCardError(null)
    try {
      const payload = {
        holder: cardForm.holder.trim(),
        number: cardForm.number.trim(),
        expiryMonth,
        expiryYear,
        cvc: cardForm.cvc.trim(),
      }
      if (editingCardId != null) {
        await subscriptionBillingApi.updateCard(socId, editingCardId, payload)
      } else {
        await subscriptionBillingApi.addCard(socId, payload)
      }
      setEditingCardId(null)
      setCardForm((current) => ({ ...current, number: '', cvc: '' }))
      setCardFormOpen(false)
      reloadCards()
      void dialog.success(tr('Facturation.carte.enregistree'))
    } catch (err) {
      setCardError(err instanceof ApiError ? err.message : tr('Facturation.carte.invalide'))
    } finally {
      setSavingCard(false)
    }
  }

  async function handlePay(method: PaymentMethod) {
    if (!socId) return
    const monthKey = new Date().toISOString().slice(0, 7)
    const latestThisMonth = paymentRows.find((p) => (p.paymentDate ?? '').slice(0, 7) === monthKey)
    let confirmReplace = false
    if (latestThisMonth) {
      const existingMonths = latestThisMonth.periodMonths ?? 1
      if (months <= existingMonths) {
        void dialog.info(tr('Facturation.meme.duree.mois'))
        return
      }
      const confirmed = await dialog.confirm(tr('Facturation.remplacer.abonnement.confirm'), {
        variant: 'question',
      })
      if (!confirmed) return
      confirmReplace = true
    }
    setPaying(method)
    try {
      if (method === 'CARD' && paymentConfig?.realPaymentEnabled) {
        const session = await subscriptionBillingApi.stripeCheckout(months, socId)
        window.location.assign(session.url)
        return
      }
      const result = await subscriptionBillingApi.pay(months, method, socId, confirmReplace)
      reload()
      void dialog.success(`${tr('Facturation.paiement.reussi')} ${result.invoiceNumber}`)
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('Facturation.paiement.impossible'))
    } finally {
      setPaying(null)
    }
  }

  async function openInvoice(paymentId: number) {
    try {
      const url = await subscriptionBillingApi.invoiceUrl(paymentId)
      window.open(url, '_blank', 'noopener,noreferrer')
      setTimeout(() => URL.revokeObjectURL(url), 60_000)
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  async function handleExport(kind: 'csv' | 'pdf') {
    if (!socId) return
    setExporting(kind)
    try {
      if (kind === 'csv') {
        await crasApi.exportCsv({ socId, month, year })
      } else {
        await crasApi.exportPdf({ socId, month, year })
      }
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setExporting(null)
    }
  }

  return (
    <div>
      <PageHeader
        title={tr('Facturation.facturation')}
        titleId="Facturation.facturation"
        subtitle={tr('Facturation.abonnement.paiements.et.chiffre.d.affaires')}
        subtitleId="Facturation.abonnement.paiements.et.chiffre.d.affaires"
        actions={
          <div className="flex items-center gap-2">
            <RefreshButton onClick={reload} />
            <Select
              id="Facturation.month"
              className="w-auto"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                <option id={`Facturation.month.${m}`} key={m} value={m}>
                  {monthLabel(m)}
                </option>
              ))}
            </Select>
            <Select
              id="Facturation.year"
              className="w-auto"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {[now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1].map((y) => (
                <option id={`Facturation.year.${y}`} key={y} value={y}>
                  {y}
                </option>
              ))}
            </Select>
          </div>
        }
      />

      {!isAdmin && user.role === 'RESPONSIBLE_SOC' && (
        <Card id="Facturation.socSelectCard" className="mb-6 p-4">
          <label id="Facturation.societe" className="flex items-center gap-2 text-sm text-gray-600">
            {tr('Facturation.societe')}
            <Select
              id="Facturation.societe.select"
              className="w-64"
              value={selectedSocId ?? ''}
              onChange={(e) => selectSoc(Number(e.target.value))}
            >
              {(userSocs ?? []).map((soc) => (
                <option id={`Facturation.societe.${soc.id}`} key={soc.id} value={soc.id}>
                  {soc.name}
                </option>
              ))}
            </Select>
          </label>
        </Card>
      )}

      {isAdmin && (
        <Card id="Facturation.socSelectCard" className="mb-6 p-4">
          <label id="Facturation.societe" className="flex items-center gap-2 text-sm text-gray-600">
            {tr('Facturation.societe')}
            <Select
              id="Facturation.societe.select"
              className="w-64"
              value={selectedSoc ?? ''}
              onChange={(e) => setSelectedSoc(e.target.value ? Number(e.target.value) : null)}
            >
              <option id="Facturation.selectionner" value="">{tr('Facturation.selectionner')}</option>
              {(socs ?? []).map((soc: SocDto) => (
                <option id={`Facturation.societe.${soc.id}`} key={soc.id} value={soc.id}>
                  {soc.name}
                </option>
              ))}
            </Select>
          </label>
        </Card>
      )}

      {user?.username === 'admin' && paymentConfig && (
        <Card id="Facturation.paiement.reel.card" className="mb-4 p-4">
          <div id="Facturation.paiement.reel.bloc" className="flex flex-wrap items-center gap-3">
            <span id="Facturation.paiement.reel" className="text-sm font-medium text-gray-700">
              {tr('Facturation.paiement.reel')}
            </span>
            <Button
              id="Facturation.paiement.reel.toggle"
              variant={paymentConfig.realPaymentEnabled ? 'danger' : 'primary'}
              disabled={togglingPayment}
              onClick={() => void toggleRealPayment()}
            >
              {togglingPayment ? <Spinner /> : tr(paymentConfig.realPaymentEnabled
                ? 'Facturation.paiement.reel.desactiver'
                : 'Facturation.paiement.reel.activer')}
            </Button>
          </div>
        </Card>
      )}

      {detailError && <ErrorBlock id="Facturation.detailError" message={detailError} />}
      {detailLoading && <LoadingBlock />}

      {detail && (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card id="Facturation.card.subscription" className="p-5">
              <p id="Facturation.abonnement" className="text-sm font-medium text-gray-500">{tr('Facturation.abonnement')}</p>
              <div className="mt-2 flex items-center gap-2">
                <p id="Facturation.subscription.plan" className="text-2xl font-bold text-gray-900">{dt(subscription?.plan ?? '—')}</p>
                {subscription && (
                  <Badge id="Facturation.subscription.status" kind={statusBadge(subscription.status)}>
                    {dt(SUBSCRIPTION_STATUS_LABELS[subscription.status] ?? subscription.status)}
                  </Badge>
                )}
              </div>
              {subscription && (
                <p id="Facturation.subscription.details" className="mt-1 text-sm text-gray-500">
                  {formatMoney(subscription.monthlyPrice)} {tr('Facturation.mois.debut')}{' '}
                  {formatDate(subscription.startDate)}
                  {subscription.status === 'TRIAL' && subscription.trialEndDate
                    && ` (${tr('Facturation.essai.duree', { days: trialDays ?? 0 })} · ${tr('Facturation.essai.jusqu.au', { date: formatDate(subscription.trialEndDate) })})`}
                  {subscription.endDate && subscription.status === 'ACTIVE'
                    && ` · ${tr('Facturation.prochaine.echeance')} ${formatDate(subscription.endDate)}`}
                </p>
              )}
              {trialNotCounted && (
                <p id="Facturation.subscription.gratuit.total" className="mt-1 text-sm text-amber-700">
                  {tr('Facturation.abonnement.resume.gratuit.total')}
                </p>
              )}
            </Card>
            <Card id="Facturation.card.revenue" className="p-5">
              <p id="Facturation.ca.mensuel.missions.actives" className="text-sm font-medium text-gray-500">{tr('Facturation.ca.mensuel.missions.actives')}</p>
              <p id="Facturation.revenue.value" className="mt-2 text-2xl font-bold text-gray-900">{formatMoney(monthlyRevenue)}</p>
              <p id="Facturation.missions.activeCount" className="mt-1 text-xs text-gray-500">{activeProjects.length} {tr('Facturation.mission.s.active.s')}</p>
            </Card>
            <Card id="Facturation.card.cra" className="p-5">
              <p id="Facturation.cra.valides" className="text-sm font-medium text-gray-500">
                {tr('Facturation.cra.valides')} {monthShort(month)} {year}
              </p>
              <p id="Facturation.cra.count" className="mt-2 text-2xl font-bold text-gray-900">{validatedCras.length}</p>
              <p id="Facturation.cra.hours" className="mt-1 text-xs text-gray-500">{validatedHours} {tr('Facturation.h.validees')}</p>
            </Card>
            <Card id="Facturation.card.paid" className="p-5">
              <p id="Facturation.total.regle" className="text-sm font-medium text-gray-500">{tr('Facturation.total.regle')}</p>
              <p id="Facturation.paid.value" className="mt-2 text-2xl font-bold text-gray-900">{formatMoney(totalPaid)}</p>
              <p id="Facturation.payments.count" className="mt-1 text-xs text-gray-500">{(detail.payments ?? []).length} {tr('Facturation.paiement.s')}</p>
            </Card>
          </div>

          <Card id="Facturation.card.companyCard" className="mt-6 p-5">
            <div className="flex items-center justify-between gap-2">
              <h3 id="Facturation.carte.titre" className="text-lg font-semibold text-gray-900">
                {tr('Facturation.carte.titre')}
              </h3>
              <IconButton
                id="Facturation.carte.ajouter"
                icon={cardFormOpen && editingCardId == null ? 'cancel' : 'add'}
                label={cardFormOpen && editingCardId == null ? tr('common.cancel') : tr('Facturation.cartes.ajouter')}
                variant={cardFormOpen && editingCardId == null ? 'neutral' : 'new'}
                onClick={() => {
                  if (cardFormOpen && editingCardId == null) {
                    cancelEditCard()
                  } else {
                    openCreateCard()
                  }
                }}
              />
            </div>
            {(companyCards ?? []).length === 0 ? (
              <p id="Facturation.carte.aucune" className="mt-2 text-sm text-amber-700">
                {tr('Facturation.carte.aucune')}
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-gray-100">
                {(companyCards ?? []).map((card) => {
                  const activeCount = (companyCards ?? []).filter((item) => item.active).length
                  return (
                    <li id={`Facturation.carte.${card.id}`} key={card.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                      <span id={`Facturation.carte.${card.id}.masquee`} className="text-sm text-gray-700">
                        {card.brand} •••• {card.last4} — {card.holder} — {card.expiryMonth}/{card.expiryYear}
                        {card.defaultCard && (
                          <span id={`Facturation.carte.${card.id}.defaut`} className="ml-2 rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">
                            {tr('Facturation.cartes.parDefaut')}
                          </span>
                        )}
                        <span id={`Facturation.carte.${card.id}.statut`} className={`ml-2 text-xs ${card.active ? 'text-green-700' : 'text-gray-400'}`}>
                          {card.active ? tr('Facturation.cartes.active') : tr('Facturation.cartes.inactive')}
                        </span>
                      </span>
                      <span className="flex flex-wrap gap-2">
                        <IconButton
                          id={`Facturation.carte.${card.id}.edit`}
                          icon={cardFormOpen && editingCardId === card.id ? 'cancel' : 'edit'}
                          label={cardFormOpen && editingCardId === card.id ? tr('common.cancel') : tr('common.edit')}
                          variant={cardFormOpen && editingCardId === card.id ? 'neutral' : 'primary'}
                          onClick={() => {
                            if (cardFormOpen && editingCardId === card.id) {
                              cancelEditCard()
                            } else {
                              startEditCard(card)
                            }
                          }}
                        />
                        {!card.defaultCard && card.active && (
                          <InlineButton id={`Facturation.carte.${card.id}.setDefault`} onClick={() => void makeDefaultCard(card.id)}>
                            {tr('Facturation.cartes.definirDefaut')}
                          </InlineButton>
                        )}
                        <InlineButton
                          id={`Facturation.carte.${card.id}.toggle`}
                          variant={card.active ? 'disable' : 'ok'}
                          disabled={card.active && activeCount <= 1}
                          onClick={() => void toggleCardActive(card.id, card.active)}
                        >
                          {card.active ? tr('Facturation.cartes.desactiver') : tr('Facturation.cartes.activer')}
                        </InlineButton>
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
            {cardFormOpen && (
            <form id="Facturation.carte.form" className="mt-3 space-y-3" onSubmit={(event) => void saveCard(event)}>
              <h4 id="Facturation.carte.form.titre" className="text-sm font-semibold text-gray-800">
                {editingCardId != null ? tr('Facturation.cartes.modifier') : tr('Facturation.cartes.ajouter')}
              </h4>
              {editingCardId != null && (
                <p id="Facturation.carte.form.renseignerNumero" className="text-xs text-amber-700">
                  {tr('Facturation.cartes.renseignerNumero')}
                </p>
              )}
              {cardError && <p id="Facturation.carte.error" className="text-sm text-red-600">{cardError}</p>}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label id="Facturation.carte.titulaire.label" className="block text-sm font-medium text-gray-700">
                  {tr('Facturation.carte.titulaire')}
                  <Input
                    id="Facturation.carte.titulaire.input"
                    value={cardForm.holder}
                    onChange={(event) => setCardForm({ ...cardForm, holder: event.target.value })}
                  />
                </label>
                <label id="Facturation.carte.numero.label" className="block text-sm font-medium text-gray-700">
                  {tr('Facturation.carte.numero')}
                  <Input
                    id="Facturation.carte.numero.input"
                    inputMode="numeric"
                    maxLength={19}
                    value={cardForm.number}
                    onChange={(event) => setCardForm({ ...cardForm, number: event.target.value })}
                  />
                </label>
                <label id="Facturation.carte.expiration.label" className="block text-sm font-medium text-gray-700">
                  {tr('Facturation.carte.expiration')}
                  <Input
                    id="Facturation.carte.expiration.input"
                    placeholder="MM/AAAA"
                    maxLength={7}
                    value={cardForm.expiry}
                    onChange={(event) => setCardForm({
                      ...cardForm,
                      expiry: formatExpiryInput(event.target.value, cardForm.expiry),
                    })}
                  />
                </label>
                <label id="Facturation.carte.cvc.label" className="block text-sm font-medium text-gray-700">
                  {tr('Facturation.carte.cvc')}
                  <Input
                    id="Facturation.carte.cvc.input"
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    value={cardForm.cvc}
                    onChange={(event) => setCardForm({ ...cardForm, cvc: event.target.value })}
                  />
                </label>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button id="Facturation.carte.enregistrer" type="submit" disabled={savingCard}>
                  {savingCard ? <Spinner /> : (editingCardId != null ? tr('common.save') : tr('Facturation.carte.enregistrer'))}
                </Button>
                {editingCardId != null && (
                  <Button id="Facturation.carte.annulerModification" type="button" variant="neutral" onClick={cancelEditCard}>
                    {tr('Facturation.cartes.annulerModification')}
                  </Button>
                )}
              </div>
            </form>
            )}
          </Card>

          <Card id="Facturation.payCard" className="mt-6 p-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-3">
                  <h3 id="Facturation.abonnement.titre" className="text-lg font-semibold text-gray-900">
                    {tr('Facturation.abonnement')}
                  </h3>
                  <Button
                    id="Facturation.historique.button"
                    type="button"
                    variant="neutral"
                    className="!w-auto"
                    onClick={() => {
                      setHistoryPage(0)
                      setHistoryOpen(true)
                    }}
                  >
                    {tr('Facturation.historique.abonnements')}
                  </Button>
                </div>
                <p id="Facturation.abonnement.actuel" className="mt-2 text-sm text-gray-700">
                  {tr('Facturation.actuel')} : {dt(subscription?.plan ?? '—')}
                  {subscription && ` ${tr('Facturation.depuis')} ${formatDate(subscription.startDate)}`}
                  {subscription?.status === 'TRIAL' && subscription.trialEndDate && (
                    <span id="Facturation.abonnement.essai">
                      {` (${tr('Facturation.essai.duree', { days: trialDays ?? 0 })} · ${tr('Facturation.essai.jusqu.au', { date: formatDate(subscription.trialEndDate) })})`}
                    </span>
                  )}
                </p>
                <div id="Facturation.abonnement.resume" className="mt-2 space-y-1 text-sm text-gray-700">
                  {freeUnlimited ? (
                    <p id="Facturation.abonnement.resume.gratuit.total">
                      {trialNotCounted
                        ? tr('Facturation.abonnement.resume.gratuit.total')
                        : tr('Facturation.abonnement.resume.gratuit.facturation')}
                    </p>
                  ) : subscription?.status === 'TRIAL' ? (
                    <p id="Facturation.abonnement.resume.essai">
                      {tr('Facturation.abonnement.resume.essai', {
                        days: trialDays ?? 0,
                        start: formatDate(subscription.startDate),
                        end: subscription.trialEndDate ? formatDate(subscription.trialEndDate) : '—',
                      })}
                    </p>
                  ) : subscription ? (
                    <p id="Facturation.abonnement.resume.payant">
                      {tr('Facturation.abonnement.resume.payant', {
                        amount: formatMoney(payAmount, detail?.soc?.currency ?? 'EUR'),
                        period: payPeriodLabel,
                        start: formatDate(payStart),
                        end: payEnd ? formatDate(payEnd) : '—',
                      })}
                    </p>
                  ) : null}
                  {expiredAccess?.licenseExpired && (
                    <p id="Facturation.abonnement.resume.expiration">
                      {expiredAccess.mode === 'BLOCKED'
                        ? tr('Facturation.abonnement.resume.expiration.bloque')
                        : tr('Facturation.abonnement.resume.expiration', {
                            mode: tr(`License.access.mode.${expiredAccess.mode}`),
                            days: expiredAccess.durationDays,
                            start: expiredAccess.startDate ? formatDate(expiredAccess.startDate) : '—',
                            end: expiredAccess.endDate ? formatDate(expiredAccess.endDate) : '—',
                          })}
                    </p>
                  )}
                </div>
                <h4 id="Facturation.payer.changer" className="mt-4 text-sm font-semibold text-gray-800">
                  {tr('Facturation.payer.changer')} :
                </h4>
                <div className="mt-3 flex flex-wrap items-end gap-3">
                  <label id="Facturation.duree.label" className="text-sm font-medium text-gray-700">
                    <span className="mb-1 block">{tr('Facturation.duree')}</span>
                    <Select id="Facturation.duree" className="w-40" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
                      <option id="Facturation.duree.1" value={1}>{tr('Facturation.mois1')}</option>
                      <option id="Facturation.duree.3" value={3}>{tr('Facturation.mois3')}</option>
                      <option id="Facturation.duree.6" value={6}>{tr('Facturation.mois6')}</option>
                      <option id="Facturation.duree.12" value={12}>{tr('Facturation.mois12')}</option>
                    </Select>
                  </label>
                  <InlineButton
                    id="Facturation.payer.cb"
                    variant="primary"
                    disabled={!paymentConfig?.cardEnabled || !paymentConfig?.billingEnabled || (!paymentConfig?.realPaymentEnabled && !(companyCards ?? []).some((card) => card.active)) || paying !== null}
                    onClick={() => void handlePay('CARD')}
                  >
                    {paying === 'CARD' ? <Spinner /> : tr('Facturation.par.cb')}
                  </InlineButton>
                  <InlineButton
                    id="Facturation.payer.paypal"
                    variant="soft"
                    disabled={!paymentConfig?.paypalEnabled || !paymentConfig?.billingEnabled || paying !== null}
                    onClick={() => void handlePay('PAYPAL')}
                  >
                    {paying === 'PAYPAL' ? <Spinner /> : tr('Facturation.par.paypal')}
                  </InlineButton>
                  <label id="Facturation.renouvellement.auto.label" className="flex items-center gap-2 pb-2 text-sm text-gray-700">
                    <input
                      id="Facturation.renouvellement.auto"
                      type="checkbox"
                      className="h-4 w-4"
                      checked={!!subscription?.autoRenew}
                      disabled={!subscription || togglingAutoRenew}
                      onChange={(event) => void toggleAutoRenew(event.target.checked)}
                    />
                    {tr('Facturation.renouvellement.auto')}
                  </label>
                </div>
                {paymentConfig && !paymentConfig.billingEnabled && (
                  <p id="Facturation.paiement.desactive" className="mt-2 text-sm text-amber-700">
                    {tr('Facturation.paiement.desactive')}
                  </p>
                )}
                {paymentConfig && !paymentConfig.cardEnabled && !paymentConfig.paypalEnabled && (
                  <p id="Facturation.moyens.paiement.desactives" className="mt-2 text-sm text-red-600">
                    {tr('Facturation.moyens.paiement.desactives')}
                  </p>
                )}
              </div>

              {paymentConfig?.testPanelEnabled && (
                <div id="Facturation.testPanel" className="rounded-lg border-2 border-dashed border-amber-400 p-3 lg:w-80 lg:shrink-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 id="Facturation.testPanel.title" className="text-sm font-semibold text-gray-900">
                      {tr('Facturation.testPanel')}
                    </h3>
                    {isAdmin && (
                      <InlineButton id="Facturation.testPanel.disable" variant="disable" onClick={() => void disableTestPanel()}>
                        {tr('Facturation.testPanel.disable')}
                      </InlineButton>
                    )}
                  </div>
                  <p id="Facturation.testPanel.autoRenew" className="mt-2 text-xs text-gray-600">
                    {tr('Facturation.testPanel.autoRenew')} : <strong>{subscription?.autoRenew ? '✓' : '—'}</strong>
                    {subscription?.renewalMonths != null && ` · ${subscription.renewalMonths} ${tr('Facturation.mois')}`}
                  </p>
                  <label id="Facturation.renouvellement.auto.2" className="mt-2 flex items-center gap-2 text-xs text-gray-700">
                    <input
                      id="Facturation.renouvellement.auto.input"
                      type="checkbox"
                      className="h-4 w-4"
                      checked={!!subscription?.autoRenew}
                      disabled={!subscription || togglingAutoRenew}
                      onChange={(event) => void toggleAutoRenew(event.target.checked)}
                    />
                    {tr('Facturation.renouvellement.auto')}
                  </label>
                  {subscription?.stripeSubscriptionId && (
                    <p id="Facturation.testPanel.stripeId" className="mt-1 text-xs text-gray-500">
                      Stripe : ••••{subscription.stripeSubscriptionId.slice(-6)}
                    </p>
                  )}
                  {!subscription?.stripeSubscriptionId && (
                    <p id="Facturation.testPanel.inactive" className="mt-1 text-xs text-amber-700">
                      {tr('Facturation.testPanel.inactive')}
                    </p>
                  )}
                  <label id="Facturation.testPanel.interval" className="mt-3 block text-xs font-medium text-gray-700">
                    {tr('Facturation.testPanel.interval')}
                    <Select
                      id="Facturation.testPanel.interval.input"
                      className="mt-1 w-full"
                      value={paymentConfig.stripeTestInterval ?? ''}
                      disabled={savingTestInterval}
                      onChange={(event) => void changeTestInterval(event.target.value)}
                    >
                      <option value="">{tr('Facturation.testPanel.interval.default')}</option>
                      <option value="day">{tr('Facturation.testPanel.interval.day')}</option>
                      <option value="week">{tr('Facturation.testPanel.interval.week')}</option>
                      <option value="month">{tr('Facturation.testPanel.interval.month')}</option>
                      <option value="year">{tr('Facturation.testPanel.interval.year')}</option>
                      <option value="minute">{tr('Facturation.testPanel.interval.minute')}</option>
                    </Select>
                  </label>
                  {paymentConfig.stripeTestInterval === 'minute' && (
                    <p id="Facturation.testPanel.minuteHint" className="mt-2 text-xs text-amber-700">
                      {tr('Facturation.testPanel.minuteHint')}
                    </p>
                  )}
                  <Button id="Facturation.testPanel.simulate" type="button" className="mt-3 w-full" disabled={simulatingRenewal || !socId} onClick={() => void simulateRenewal()}>
                    {simulatingRenewal ? <Spinner /> : tr('Facturation.testPanel.simulate')}
                  </Button>
                  {autoRefreshing && (
                    <p id="Facturation.testPanel.autoRefresh" className="mt-2 text-xs text-green-700">
                      {tr('Facturation.testPanel.autoRefresh')}
                    </p>
                  )}
                </div>
              )}
            </div>
          </Card>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card id="Facturation.card.missions" className="p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-semibold text-gray-900" id="Facturation.missions.facturables">{tr('Facturation.missions.facturables')}</h3>
                <div className="flex gap-2">
                  <InlineButton id="Facturation.export.csv" onClick={() => handleExport('csv')} disabled={exporting !== null}>
                    {exporting === 'csv' ? <Spinner /> : 'CRA CSV'}
                  </InlineButton>
                  <InlineButton id="Facturation.export.pdf" onClick={() => handleExport('pdf')} disabled={exporting !== null}>
                    {exporting === 'pdf' ? <Spinner /> : 'CRA PDF'}
                  </InlineButton>
                </div>
              </div>
              <div className="mt-4 divide-y divide-gray-100">
                {activeProjects.map((p) => (
                  <div id={`Facturation.mission.${p.id}`} key={p.id} className="flex items-center justify-between py-3">
                    <div>
                      <p id={`Facturation.mission.${p.id}.name`} className="font-medium text-gray-900">{p.name}</p>
                      <p id={`Facturation.mission.${p.id}.client`} className="text-xs text-gray-500">
                        {p.client?.name ?? 'Client inconnu'} · {formatDate(p.startDate)} → {formatDate(p.endDate)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p id={`Facturation.mission.${p.id}.amount`} className="font-semibold text-gray-900">
                        {formatMoney((p.dailyRate ?? 0) * 21, p.currency ?? 'EUR')}
                        <span id={`Facturation.mission.${p.id}.month`} className="text-xs font-normal text-gray-500"> {tr('Facturation.mois')}</span>
                      </p>
                      <p id={`Facturation.mission.${p.id}.tjm`} className="text-xs text-gray-500">{tr('Facturation.tjm')} {formatMoney(p.dailyRate, p.currency ?? 'EUR')}</p>
                    </div>
                  </div>
                ))}
                {activeProjects.length === 0 && (
                  <p id="Facturation.aucune.mission.active" className="py-6 text-center text-sm text-gray-400">{tr('Facturation.aucune.mission.active')}</p>
                )}
              </div>
            </Card>

            <Card id="Facturation.card.payments" className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-semibold text-gray-900" id="Facturation.paiements">{tr('Facturation.paiements')}</h3>
                {user?.role === 'RESPONSIBLE_SOC' && (
                  <Button
                    id="Facturation.paiements.simules.supprimer"
                    variant="danger"
                    disabled={deletingSimulated}
                    onClick={() => void deleteSimulatedPayments()}
                  >
                    {deletingSimulated ? <Spinner /> : tr('Facturation.paiements.simules.supprimer')}
                  </Button>
                )}
              </div>
              <div className="mt-4 divide-y divide-gray-100">
                {visiblePayments.map((p) => (
                  <div id={`Facturation.payment.${p.id}`} key={p.id} className="flex items-center justify-between py-3">
                    <div>
                      <p id={`Facturation.payment.${p.id}.amount`} className="font-medium text-gray-900">{formatMoney(p.amount)}</p>
                      <p id={`Facturation.payment.${p.id}.details`} className="text-xs text-gray-500">
                        {formatDate(p.paymentDate)} · {p.method} ·{' '}
                        <span id={`Facturation.payment.${p.id}.type`}>
                          {p.simulated ? tr('Facturation.paiement.simule') : tr('Facturation.paiement.reel.label')}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span id={`Facturation.payment.${p.id}.reference`} className="text-xs text-gray-400">
                        {p.invoiceNumber ?? p.reference ?? '—'}
                      </span>
                      {p.invoiceNumber && (
                        <InlineButton id={`Facturation.payment.${p.id}.invoice`} onClick={() => void openInvoice(p.id)}>
                          {tr('Facturation.facture.telecharger')}
                        </InlineButton>
                      )}
                    </div>
                  </div>
                ))}
                {paymentRows.length === 0 && (
                  <p id="Facturation.aucun.paiement.enregistre" className="py-6 text-center text-sm text-gray-400">{tr('Facturation.aucun.paiement.enregistre')}</p>
                )}
              </div>
              <Pagination
                page={paymentsSafePage}
                totalPages={paymentsTotalPages}
                total={paymentRows.length}
                onChange={setPaymentsPage}
                idPrefix="Facturation.payments"
              />
            </Card>
          </div>
        </>
      )}

      {!detailLoading && !detail && !detailError && (
        <Card id="Facturation.noSelection" className="flex flex-col items-center justify-center py-14">
          <p id="Facturation.selectionnez.une.societe" className="text-sm font-medium text-gray-900">{tr('Facturation.selectionnez.une.societe')}</p>
          <p id="Facturation.aucune.donnee.de.facturation" className="mt-1 text-sm text-gray-500">{tr('Facturation.aucune.donnee.de.facturation')}</p>
        </Card>
      )}

      {historyOpen && (
        <Modal
          open
          onClose={() => setHistoryOpen(false)}
          titleId="Facturation.historique.titre"
          title={tr('Facturation.historique.abonnements')}
          size="lg"
        >
          <div id="Facturation.historique.liste" className="max-h-80 space-y-2 overflow-y-auto pr-1">
            {historyPeriods.length === 0 ? (
              <p id="Facturation.historique.vide" className="text-sm text-gray-500">
                {tr('Facturation.historique.vide')}
              </p>
            ) : visibleHistory.map((period) => (
              <div key={period.key} id={`Facturation.historique.${period.key}`} className="rounded-lg border border-gray-200 px-3 py-2 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge id={`Facturation.historique.${period.key}.type`} kind={period.kind === 'TRIAL' ? 'info' : 'success'}>
                    {period.kind === 'TRIAL' ? tr('Facturation.historique.essai') : tr('Facturation.historique.payant')}
                  </Badge>
                  <span id={`Facturation.historique.${period.key}.dates`} className="text-gray-700">
                    {formatDate(period.startDate)} → {period.endDate ? formatDate(period.endDate) : '—'}
                  </span>
                  {period.kind === 'PAID' && period.amount != null && (
                    <span id={`Facturation.historique.${period.key}.amount`} className="font-medium text-gray-900">
                      {formatMoney(period.amount, detail?.soc?.currency ?? 'EUR')}
                    </span>
                  )}
                  {period.simulated && (
                    <Badge id={`Facturation.historique.${period.key}.simulated`} kind="muted">
                      {tr('Facturation.historique.simule')}
                    </Badge>
                  )}
                </div>
              </div>
            ))}
          </div>
          <Pagination
            idPrefix="Facturation.historique"
            page={historySafePage}
            totalPages={historyTotalPages}
            total={historyPeriods.length}
            onChange={setHistoryPage}
          />
        </Modal>
      )}
    </div>
  )
}
