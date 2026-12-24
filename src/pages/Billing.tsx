import { tr } from '../i18n/translate'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { billingApi } from '../api/billing'
import { activitiesApi } from '../api/activities'
import { clientsApi } from '../api/clients'
import { projectsApi } from '../api/projects'
import { ApiError } from '../api/client'
import { useAsync } from '../lib/useAsync'
import { formatDate, formatDateTime, formatMoney, monthLabel, monthShort } from '../lib/format'
import { normalizeVatRate, socVatRate } from '../lib/vat'
import { useSoc } from '../soc/SocContext'
import { Card, Field, Input, RefreshButton, Select, Textarea, Button, IconButton } from '../components/ui'
import { MonthPicker } from '../components/MonthPicker'
import { EmptyState, ErrorBlock, LoadingBlock, Modal, PageHeader, Table } from '../components/data'
import { dialog } from '../components/dialog'
import { BILLING_STATUS_LABELS, billingStatusBadgeClass } from '../lib/billingStatus'
import { ValidationFlag } from '../components/FlagField'
import { RichTextArea } from '../components/RichTextArea'
import { PositifInput, StrictPositifInput, isPositiveValue } from '../components/PositifInput'
import { sanitizeHtml } from '../lib/sanitizeHtml'
import type { BillingDocumentDto, BillingDiscountType, BillingDocumentStatus, BillingDocumentType, BillingLineRequest, BillingSendHistoryDto, ClientDto } from '../api/types'

interface LineForm {
  description: string
  quantity: string
  unitPrice: string
  quantityValid?: boolean | null
  priceValid?: boolean | null
}

const WORKFLOW_EVENT_LABELS: Record<string, string> = {
  CREATED: 'Créé',
  UPDATED: 'Modifié',
  STATUS_CHANGED: 'Statut modifié',
  SENT: 'Envoyé',
  VALIDATED: 'Validé',
  REJECTED: 'Rejeté',
  PAID: 'Payé',
  DUPLICATED: 'Dupliqué',
  INVOICED: 'Facturé',
}

export function Billing() {
  const { user } = useAuth()
  const { selectedSocId, selectedSoc } = useSoc()
  const socId = selectedSocId ?? user?.socId ?? null
  const defaultVatRate = String(socVatRate(selectedSoc))
  const canEdit = user?.role === 'ADMIN' || user?.role === 'RESPONSIBLE_SOC' || user?.role === 'MANAGER'

  const now = new Date()
  const currentPeriod = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  const [generateMonth, setGenerateMonth] = useState(currentPeriod)
  const [revenueYear, setRevenueYear] = useState(now.getFullYear())
  const [chartScale, setChartScale] = useState(100)
  const [typeFilter, setTypeFilter] = useState<'ALL' | BillingDocumentType>('ALL')
  const [missionFilter, setMissionFilter] = useState('')
  const [dateFilter, setDateFilter] = useState('')
  const { data, loading, error, reload, setData } = useAsync(
    () => billingApi.list(socId, typeFilter === 'ALL' ? undefined : typeFilter),
    [socId, typeFilter],
  )
  const { data: projects } = useAsync(
    () => (socId ? projectsApi.findAll({ socId }) : Promise.resolve([])),
    [socId],
  )
  const { data: activities } = useAsync(
    () => (socId ? activitiesApi.findAll({ socId }) : Promise.resolve([])),
    [socId],
  )
  const { data: clients } = useAsync(
    () => (socId ? clientsApi.findAll(socId) : Promise.resolve([])),
    [socId],
  )
  // Seules les activités de type MISSION rattachées à un projet dont le client appartient
  // à la société sélectionnée peuvent être facturées (pas les congés/formations ni les
  // missions d'une autre société).
  const selectedClientIds = new Set((clients ?? []).map((c) => c.id))
  const missionProjectIds = new Set(
    (projects ?? [])
      .filter((p) => p.client?.id != null && selectedClientIds.has(p.client.id))
      .map((p) => p.id),
  )
  const missionActivities = (activities ?? []).filter(
    (a) => a.type?.code === 'MISSION'
      && a.project?.id != null
      && missionProjectIds.has(a.project.id),
  )
  const { data: generateMonths, reload: reloadGenerateMonths } = useAsync(
    () => (socId ? billingApi.generateMonths(socId) : Promise.resolve([])),
    [socId],
  )
  const selectedGenerateMonth =
    (generateMonths ?? []).some((m) => m.period === generateMonth)
      ? generateMonth
      : (generateMonths ?? [])[0]?.period ?? generateMonth
  const selectedMonthInfo = (generateMonths ?? []).find((m) => m.period === selectedGenerateMonth)

  const filtered = (data ?? [])
    .filter((d) => {
      if (!d) return false
      if (missionFilter && String(d.projectId ?? '') !== missionFilter) return false
      if (dateFilter && !d.issueDate?.startsWith(dateFilter)) return false
      return true
    })
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))

  const dashboard = useMemo(() => {
    const docs = (data ?? []).filter((d): d is BillingDocumentDto => Boolean(d))
    const total = (arr: BillingDocumentDto[]) => arr.reduce((sum, d) => sum + (d?.totalTtc ?? 0), 0)
    const quotes = docs.filter((d) => d?.type === 'QUOTE')
    const invoices = docs.filter((d) => d?.type === 'INVOICE')
    const paid = invoices.filter((d) => d?.status === 'PAID')
    const pending = invoices.filter((d) => d?.status === 'DRAFT' || d?.status === 'SENT')
    return {
      quoteCount: quotes.length,
      quoteTotal: total(quotes),
      invoiceCount: invoices.length,
      invoiceTotal: total(invoices),
      paidCount: paid.length,
      paidTotal: total(paid),
      pendingCount: pending.length,
      pendingTotal: total(pending),
    }
  }, [data])

  const revenue = useMemo(() => {
    const invoices = (data ?? [])
      .filter((d): d is BillingDocumentDto => Boolean(d))
      .filter((d) => d?.type === 'INVOICE' && Boolean(d?.issueDate))
    const years = Array.from(new Set(invoices.map((d) => Number(d.issueDate.slice(0, 4))))).sort((a, b) => b - a)
    const monthly = Array.from({ length: 12 }, (_, index) => {
      const month = index + 1
      const total = invoices
        .filter((d) => Number(d.issueDate.slice(0, 4)) === revenueYear && Number(d.issueDate.slice(5, 7)) === month)
        .reduce((sum, d) => sum + (d.totalTtc ?? 0), 0)
      return { month, total }
    })
    const yearly = years.map((year) => ({
      year,
      total: invoices
        .filter((d) => Number(d.issueDate.slice(0, 4)) === year)
        .reduce((sum, d) => sum + (d.totalTtc ?? 0), 0),
    }))
    const max = Math.max(1, ...monthly.map((m) => m.total))
    const availableYears = Array.from(new Set([revenueYear, ...years])).sort((a, b) => b - a)
    return { monthly, yearly, max, availableYears }
  }, [data, revenueYear])
  const cappedScale = Math.min(chartScale, 90)

  const [modalOpen, setModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [form, setForm] = useState({
    type: 'QUOTE' as BillingDocumentType,
    projectId: '',
    activityId: '',
    clientId: '',
    missionLabel: '',
    notes: '',
    discount: '',
    discountType: 'PERCENT' as BillingDiscountType,
    vatRate: defaultVatRate,
    status: 'DRAFT' as BillingDocumentStatus,
  })
  const [missionMode, setMissionMode] = useState<'LIST' | 'FREE'>('LIST')
  const [formLines, setFormLines] = useState<LineForm[]>([{ description: '', quantity: '1', unitPrice: '0' }])
  // La mission (activité de type MISSION) détermine le projet : une seule liste « Mission ».
  const selectedMission = missionActivities.find((a) => String(a.id) === form.activityId) ?? null
  const findClient = (id: number | null | undefined): ClientDto | null =>
    id != null ? (clients ?? []).find((c) => c.id === id) ?? null : null
  const formClient = missionMode === 'FREE'
    ? findClient(form.clientId ? Number(form.clientId) : null)
    : findClient(selectedMission?.project?.clientId)
      ?? (clients ?? []).find((c) => c.name === selectedMission?.project?.clientName) ?? null

  const [viewing, setViewing] = useState<BillingDocumentDto | null>(null)
  const [openDocError, setOpenDocError] = useState<string | null>(null)
  const [viewSaving, setViewSaving] = useState(false)
  const [viewError, setViewError] = useState<string | null>(null)
  const [editStatus, setEditStatus] = useState<BillingDocumentStatus>('DRAFT')
  const [editActivityId, setEditActivityId] = useState('')
  const [sendHistory, setSendHistory] = useState<BillingSendHistoryDto[]>([])
  const [sendDoc, setSendDoc] = useState<BillingDocumentDto | null>(null)
  const [sendPreview, setSendPreview] = useState<{ recipient: string; subject: string; body: string } | null>(null)
  const [sendPdfUrl, setSendPdfUrl] = useState<string | null>(null)
  const [sendSubject, setSendSubject] = useState('')
  const [sendBody, setSendBody] = useState('')
  const [sending, setSending] = useState(false)
  const [editVat, setEditVat] = useState('20')
  const [editDiscount, setEditDiscount] = useState('0')
  const [editDiscountType, setEditDiscountType] = useState<BillingDiscountType>('PERCENT')
  const [editNotes, setEditNotes] = useState('')
  const [editLines, setEditLines] = useState<LineForm[]>([])
  const [result, setResult] = useState<{ doc: BillingDocumentDto; kind: 'invoice' | 'duplicate' } | null>(null)
  const [switchToResult, setSwitchToResult] = useState(true)
  // Document à ouvrir après fermeture d'une popup de résultat (facture générée / duplication).
  const [pendingOpen, setPendingOpen] = useState<BillingDocumentDto | null>(null)
  const locked = viewing?.frozen === true || viewing?.status === 'CANCELLED'
  const paidTarget = viewing ? Math.abs(viewing.totalTtc ?? 0) : 0
  const isPaidTotally = viewing?.status === 'PAID'
    || (paidTarget > 0 && (viewing?.paidAmount ?? 0) >= paidTarget)

  // Ferme d'abord le devis puis ouvre le document cible dans une nouvelle popup.
  useEffect(() => {
    if (!pendingOpen) return
    openView(pendingOpen)
    setPendingOpen(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingOpen])

  function resetForm() {
    setForm({ type: 'QUOTE', projectId: '', activityId: '', clientId: '', missionLabel: '', notes: '', discount: '', discountType: 'PERCENT', vatRate: defaultVatRate, status: 'DRAFT' })
    setMissionMode('LIST')
    setFormLines([{ description: '', quantity: '1', unitPrice: '0' }])
    setFormError(null)
  }

  function openNewDocument() {
    setPendingOpen(null)
    setResult(null)
    setSwitchToResult(true)
    resetForm()
    setModalOpen(true)
  }

  /** Flag d'une colonne : null si toutes les lignes sont vides, X si au moins une est invalide. */
  function aggregateFlag(flags: (boolean | null)[]): boolean | null {
    const filled = flags.filter((flag): flag is boolean => flag !== null)
    if (filled.length === 0) return null
    return filled.every(Boolean)
  }

  function hasInvalidLine(lines: LineForm[]): boolean {
    return lines.some((line) => {
      if (!line.description.trim()) return false
      const quantity = Number(line.quantity)
      const unitPrice = Number(line.unitPrice)
      return line.quantityValid === false || line.priceValid === false
        || !Number.isFinite(quantity) || quantity < 0
        || !Number.isFinite(unitPrice) || unitPrice <= 0
    })
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!formLines.some((l) => l.description.trim())) {
      setFormError('Au moins une ligne requise')
      return
    }
    if (hasInvalidLine(formLines)) {
      setFormError('La quantité ne peut pas être négative et le prix unitaire doit être supérieur à 0.')
      return
    }
    if (missionMode === 'FREE') {
      if (!form.missionLabel.trim()) {
        setFormError('Saisissez la mission')
        return
      }
      if (!form.clientId) {
        setFormError('Sélectionnez le client')
        return
      }
    }
    setSubmitting(true)
    setFormError(null)
    try {
      const created = await billingApi.create({
        socId,
        projectId: missionMode === 'LIST' ? selectedMission?.project?.id ?? null : null,
        activityId: missionMode === 'LIST' && form.activityId ? Number(form.activityId) : null,
        clientId: missionMode === 'FREE' ? Number(form.clientId) : selectedMission?.project?.clientId ?? null,
        missionLabel: missionMode === 'FREE' ? form.missionLabel.trim() : null,
        type: form.type,
        parentQuoteId: null,
        status: form.status,
        vatRate: normalizeVatRate(form.vatRate, socVatRate(selectedSoc)),
        discount: Number(form.discount) || 0,
        discountType: form.discountType,
        notes: form.notes || undefined,
        lines: formLines
          .filter((l) => l.description.trim())
          .map((l) => ({
            description: l.description.trim(),
            quantity: Number(l.quantity),
            unitPrice: Number(l.unitPrice),
          })),
      })
      setData((prev) => (prev ? [created, ...prev] : [created]))
      setModalOpen(false)
      resetForm()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(doc: BillingDocumentDto) {
    const ok = await dialog.confirm('Supprimer ce document ?')
    if (!ok) return
    try {
      await billingApi.delete(doc.id)
      setData((prev) => (prev ? prev.filter((d) => d?.id !== doc.id) : prev))
      if (viewing?.id === doc.id) setViewing(null)
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  async function handleGenerateMonthly() {
    if (!socId || !selectedGenerateMonth) return
    const year = Number(selectedGenerateMonth.slice(0, 4))
    const month = Number(selectedGenerateMonth.slice(5, 7))
    const overwrite = selectedMonthInfo?.alreadyGenerated ?? false
    const message = overwrite
      ? `Des factures existent déjà pour ${month}/${year}. Voulez-vous les écraser ?`
      : `Générer les factures des missions en régie pour ${month}/${year} ?`
    const ok = await dialog.confirm(message)
    if (!ok) return
    try {
      const created = await billingApi.generateMonthly(year, month, socId, overwrite)
      if (overwrite) {
        reload()
      } else if (created.length > 0) {
        setData((prev) => [...created, ...(prev ?? [])])
      }
      reloadGenerateMonths()
      dialog.success(`${created.length} facture(s) générée(s)`)
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  function closeSend() {
    setSendDoc(null)
    setSendPreview(null)
    if (sendPdfUrl) {
      URL.revokeObjectURL(sendPdfUrl)
    }
    setSendPdfUrl(null)
  }

  async function openSend(doc: BillingDocumentDto) {
    let target = doc
    try {
      // Enregistre implicitement les modifications de la fiche avant de générer le mail/PDF.
      if (viewing && viewing.id === doc.id && !viewing.frozen) {
        if (hasInvalidLine(editLines)) {
          setViewError('La quantité ne peut pas être négative et le prix unitaire doit être supérieur à 0.')
          return
        }
        target = await billingApi.update(viewing.id, buildEditPayload())
        setData((prev) => (prev ? prev.map((d) => (d.id === target.id ? target : d)) : [target]))
        setViewing(target)
      }
      const [preview, url] = await Promise.all([
        billingApi.sendPreview(target.id),
        billingApi.pdfUrl(target.id),
      ])
      setSendDoc(target)
      setSendPreview(preview)
      setSendSubject(preview.subject)
      setSendBody(preview.body)
      setSendPdfUrl(url)
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  async function confirmSend() {
    if (!sendDoc || !sendPreview) return
    setSending(true)
    try {
      const updated = await billingApi.send(sendDoc.id, { subject: sendSubject, body: sanitizeHtml(sendBody) })
      setData((prev) => (prev ? prev.map((d) => (d.id === updated.id ? updated : d)) : [updated]))
      if (viewing?.id === updated.id) {
        setViewing(updated)
        setEditStatus(updated.status)
        setSendHistory(await billingApi.sendHistory(updated.id))
      }
      dialog.success('Document envoyé au client')
      closeSend()
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setSending(false)
    }
  }

  function openView(doc: BillingDocumentDto) {
    setViewing(doc)
    setSendHistory([])
    void billingApi.sendHistory(doc.id).then(setSendHistory).catch(() => setSendHistory([]))
    setViewError(null)
    setEditStatus(doc.status)
    setEditActivityId(doc.activityId ? String(doc.activityId) : '')
    setEditVat(String(doc.vatRate))
    setEditDiscount(String(doc.discount))
    setEditDiscountType(doc.discountType)
    setEditNotes(doc.notes ?? '')
    setEditLines(doc.lines.map((l) => ({ description: l.description, quantity: String(l.quantity), unitPrice: String(l.unitPrice) })))
  }

  useEffect(() => {
    let cancelled = false
    const openFromLink = (rawId: string | null) => {
      if (!rawId) return
      const id = Number(rawId)
      if (!Number.isFinite(id)) return
      setOpenDocError(null)
      billingApi
        .getById(id)
        .then((doc) => {
          if (!cancelled) openView(doc)
        })
        .catch((err) => {
          if (cancelled) return
          const message = err instanceof ApiError && err.status === 404
            ? "Ce document n'est plus accessible."
            : err instanceof ApiError
              ? err.message
              : "Ce document n'est plus accessible."
          setOpenDocError(message)
        })
    }
    const params = new URLSearchParams(window.location.search)
    const queryDocumentId = params.get('documentId')
    const storedDocumentId = sessionStorage.getItem('soc360.openBillingDocument')
    const documentIdToOpen = queryDocumentId ?? storedDocumentId
    if (documentIdToOpen) {
      sessionStorage.removeItem('soc360.openBillingDocument')
      openFromLink(documentIdToOpen)
      if (queryDocumentId) {
        window.history.replaceState({}, '', window.location.pathname)
      }
    }
    const onOpenDocument = (event: Event) => {
      const detail = (event as CustomEvent<{ documentId?: string }>).detail
      if (detail?.documentId) {
        sessionStorage.removeItem('soc360.openBillingDocument')
      }
      openFromLink(detail?.documentId ?? null)
    }
    window.addEventListener('soc360:open-billing-document', onOpenDocument)
    return () => {
      cancelled = true
      window.removeEventListener('soc360:open-billing-document', onOpenDocument)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function buildEditPayload() {
    const lines: BillingLineRequest[] = editLines
      .filter((l) => l.description.trim())
      .map((l) => ({
        description: l.description.trim(),
        quantity: Number(l.quantity),
        unitPrice: Number(l.unitPrice),
      }))
    return {
      activityId: editActivityId ? Number(editActivityId) : null,
      vatRate: normalizeVatRate(editVat, socVatRate(selectedSoc)),
      discount: Number(editDiscount) || 0,
      discountType: editDiscountType,
      notes: editNotes || undefined,
      lines,
    }
  }

  async function handleViewSave() {
    if (!viewing) return
    if (hasInvalidLine(editLines)) {
      setViewError('La quantité ne peut pas être négative et le prix unitaire doit être supérieur à 0.')
      return
    }
    setViewSaving(true)
    setViewError(null)
    try {
      const updated = await billingApi.update(viewing.id, buildEditPayload())
      setData((prev) => (prev ? prev.map((d) => (d.id === updated.id ? updated : d)) : [updated]))
      setViewing(updated)
    } catch (err) {
      setViewError(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setViewSaving(false)
    }
  }

  async function handleConvertToInvoice(doc: BillingDocumentDto) {
    if (!socId) return
    try {
      const created = await billingApi.create({
        socId,
        projectId: doc.projectId,
        activityId: doc.activityId,
        consultantId: doc.consultantId,
        clientId: doc.clientId,
        missionLabel: doc.missionLabel,
        parentQuoteId: doc.id,
        type: 'INVOICE',
        vatRate: doc.vatRate,
        discount: doc.discount,
        discountType: doc.discountType,
        notes: doc.notes || undefined,
        lines: doc.lines.map((l) => ({
          description: l.description,
          quantity: l.quantity,
          unitPrice: l.unitPrice,
        })),
      })
      const frozenQuote: BillingDocumentDto = {
        ...doc,
        validated: true,
        frozen: true,
        generatedInvoiceId: created.id,
        generatedInvoiceNumber: created.number,
      }
      setData((prev) => {
        const list = prev ? prev.map((d) => (d.id === doc.id ? frozenQuote : d)) : [frozenQuote]
        return [created, ...list]
      })
      setViewing(frozenQuote)
      setSwitchToResult(true)
      setResult({ doc: created, kind: 'invoice' })
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  async function handleDuplicate(doc: BillingDocumentDto) {
    try {
      const copy = await billingApi.duplicate(doc.id)
      setData((prev) => (prev
        ? [copy, ...prev.map((item) => (item.id === doc.id && doc.type === 'INVOICE'
            ? { ...item, status: 'CANCELLED' as BillingDocumentStatus }
            : item))]
        : [copy]))
      // Ferme le document courant puis ouvre la copie (nouveau numéro).
      setViewing(null)
      setPendingOpen(copy)
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  async function handleCancelInvoice(doc: BillingDocumentDto) {
    let reason: string | null = null
    while (reason === null || !reason.trim()) {
      reason = await dialog.prompt('Motif de l’annulation de la facture :', '', {
        multiline: true,
        variant: 'question',
        title: 'Annuler la facture',
        okLabel: 'Annuler la facture',
        cancelLabel: 'Retour',
        danger: true,
      })
      if (reason === null) return
      if (!reason.trim()) {
        await dialog.error('Le motif d’annulation est obligatoire.')
      }
    }
    try {
      const updated = await billingApi.cancel(doc.id, reason.trim())
      setData((prev) => (prev ? prev.map((item) => (item.id === updated.id ? updated : item)) : [updated]))
      setViewing(updated)
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  async function handleRecordPayment(doc: BillingDocumentDto) {
    const input = await dialog.prompt('Montant encaissé :', '', { variant: 'question' })
    if (input === null) return
    const amount = Number(input.replace(',', '.'))
    if (!Number.isFinite(amount) || amount <= 0) {
      void dialog.error('Montant invalide')
      return
    }
    try {
      const updated = await billingApi.recordPayment(doc.id, amount)
      setData((prev) => (prev ? prev.map((item) => (item.id === updated.id ? updated : item)) : [updated]))
      setViewing(updated)
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  async function openLinked(id: number) {
    try {
      openView(await billingApi.getById(id))
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  function handleResultConfirm() {
    if (!result) return
    const target = switchToResult ? result.doc : null
    setResult(null)
    if (target) {
      // Ferme la form courante (devis) puis ouvre la facture générée dans une popup.
      setViewing(null)
      setPendingOpen(target)
    }
  }

  const formQuantityFlag = aggregateFlag(formLines.map((l) => l.quantityValid ?? isPositiveValue(l.quantity, false)))
  const formPriceFlag = aggregateFlag(formLines.map((l) => l.priceValid ?? isPositiveValue(l.unitPrice, true)))
  const editQuantityFlag = aggregateFlag(editLines.map((l) => l.quantityValid ?? isPositiveValue(l.quantity, false)))
  const editPriceFlag = aggregateFlag(editLines.map((l) => l.priceValid ?? isPositiveValue(l.unitPrice, true)))

  return (
    <div>
      <PageHeader
        title="Devis & Factures"
        titleId="Billing.title"
        actions={
          <div className="flex items-end gap-2">
            <RefreshButton onClick={reload} />
            {canEdit && (generateMonths ?? []).length > 0 && (
              <Field label="Mois à facturer" id="Billing.generateMonth.label">
                <Select id="Billing.generateMonth" className="w-auto" value={selectedGenerateMonth} onChange={(e) => setGenerateMonth(e.target.value)}>
                  {(generateMonths ?? []).map((m) => (
                    <option key={m.period} value={m.period}>
                      {monthLabel(Number(m.period.slice(5, 7)))} {m.period.slice(0, 4)}
                      {m.alreadyGenerated ? ' *' : ''}
                    </option>
                  ))}
                </Select>
              </Field>
            )}
            {canEdit && (
              <IconButton icon="save" variant="primary" label="Générer les factures du mois sélectionné" id="Billing.generateMonthly" onClick={handleGenerateMonthly} />
            )}
            {canEdit && (
              <IconButton icon="add" variant="new" label="Nouveau" id="Billing.new" onClick={openNewDocument} />
            )}
          </div>
        }
      />

      <div className="mb-4 flex w-fit items-end gap-2">
        <Field label="Type" id="Billing.typeFilter.label">
          <Select id="Billing.typeFilter" className="w-[50px]" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as 'ALL' | BillingDocumentType)}>
            <option value="ALL">Tous</option>
            <option value="QUOTE">Devis</option>
            <option value="INVOICE">Factures</option>
          </Select>
        </Field>
        <Field label="Mission" id="Billing.missionFilter.label">
          <Select id="Billing.missionFilter" className="w-[100px]" value={missionFilter} onChange={(e) => setMissionFilter(e.target.value)}>
            <option value="">Toutes missions</option>
            {(projects ?? []).map((p) => (
              <option key={p.id} value={p.id}>{p.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="Date" id="Billing.dateFilter.label">
          <div className="w-fit [&_.react-datepicker-wrapper]:!w-auto">
            <MonthPicker id="Billing.dateFilter" className="w-auto" value={dateFilter} onChange={(value) => setDateFilter(value)} placeholder="Tous les mois" />
          </div>
        </Field>
      </div>

      {openDocError && <div className="mb-4"><ErrorBlock id="Billing.openDocumentError" message={openDocError} /></div>}
      {error && <ErrorBlock id="Billing.error" message={error} />}
      {loading && <LoadingBlock />}

      {!loading && filtered.length === 0 && (
        <EmptyState title="Aucun document" titleId="Billing.empty" />
      )}

      {!loading && filtered.length > 0 && (
        <Table
          paginate
          rowKey={(d) => d.id}
          rows={filtered}
          onRowClick={(d) => openView(d)}
          columns={[
            { key: 'number', label: 'Numéro', render: (d) => <span id={`Billing.row.${d.id}.number`}>{d.number}</span> },
            { key: 'type', label: 'Type', render: (d) => <span id={`Billing.row.${d.id}.type`}>{d.type === 'QUOTE' ? 'Devis' : 'Facture'}</span> },
            {
              key: 'status',
              label: 'Statut',
              render: (d) => (
                <span
                  id={`Billing.row.${d.id}.status`}
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${billingStatusBadgeClass(d.status)}`}
                >
                  {BILLING_STATUS_LABELS[d.status]}
                </span>
              ),
            },
            { key: 'project', label: 'Mission', render: (d) => <span id={`Billing.row.${d.id}.project`}>{d.projectName ?? d.missionLabel ?? d.activityName ?? '—'}</span> },
            { key: 'date', label: 'Date', render: (d) => <span id={`Billing.row.${d.id}.date`}>{formatDate(d.issueDate)}</span> },
            { key: 'ht', label: 'HT', render: (d) => <span id={`Billing.row.${d.id}.ht`} className="block text-right">{formatMoney(d.totalHt)}</span> },
            { key: 'ttc', label: 'TTC', render: (d) => <span id={`Billing.row.${d.id}.ttc`} className="block text-right">{formatMoney(d.totalTtc)}</span> },
            { key: 'sentAt', label: 'Envoyé le', render: (d) => <span id={`Billing.row.${d.id}.sentAt`}>{formatDateTime(d.sentToClientAt)}</span> },
            { key: 'sendCount', label: 'Envois', render: (d) => <span id={`Billing.row.${d.id}.sendCount`}>{d.sendCount}</span> },
            {
              key: 'actions',
              label: '',
              render: (d) => canEdit ? (
                <div className="flex items-center gap-1">
                  {d.status !== 'CANCELLED' && (
                    <IconButton icon="send" variant="primary" label="Envoyer par email" id={`Billing.row.${d.id}.send`} disabled={d.frozen} onClick={(e) => { e.stopPropagation(); openSend(d) }} />
                  )}
                  {!d.frozen && (
                    <IconButton icon="delete" variant="danger" label="Supprimer" id={`Billing.row.${d.id}.delete`} onClick={(e) => { e.stopPropagation(); handleDelete(d) }} />
                  )}
                </div>
              ) : null,
            },
          ]}
        />
      )}

      {!loading && (data ?? []).length > 0 && (
        <div className="mt-8">
          <h3 id="Billing.dashboard.title" className="mb-3 text-lg font-semibold text-gray-900">
            Tableau de bord
          </h3>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card id="Billing.dashboard.quotes" className="p-5">
              <p id="Billing.dashboard.quotes.label" className="text-sm font-medium text-gray-500">Devis</p>
              <p id="Billing.dashboard.quotes.count" className="mt-2 text-2xl font-bold text-gray-900">{dashboard.quoteCount}</p>
              <p id="Billing.dashboard.quotes.total" className="mt-1 text-xs text-gray-500">{formatMoney(dashboard.quoteTotal)}</p>
            </Card>
            <Card id="Billing.dashboard.invoices" className="p-5">
              <p id="Billing.dashboard.invoices.label" className="text-sm font-medium text-gray-500">Factures</p>
              <p id="Billing.dashboard.invoices.count" className="mt-2 text-2xl font-bold text-gray-900">{dashboard.invoiceCount}</p>
              <p id="Billing.dashboard.invoices.total" className="mt-1 text-xs text-gray-500">{formatMoney(dashboard.invoiceTotal)}</p>
            </Card>
            <Card id="Billing.dashboard.paid" className="p-5">
              <p id="Billing.dashboard.paid.label" className="text-sm font-medium text-gray-500">Factures payées</p>
              <p id="Billing.dashboard.paid.count" className="mt-2 text-2xl font-bold text-gray-900">{dashboard.paidCount}</p>
              <p id="Billing.dashboard.paid.total" className="mt-1 text-xs text-gray-500">{formatMoney(dashboard.paidTotal)}</p>
            </Card>
            <Card id="Billing.dashboard.pending" className="p-5">
              <p id="Billing.dashboard.pending.label" className="text-sm font-medium text-gray-500">Factures en attente</p>
              <p id="Billing.dashboard.pending.count" className="mt-2 text-2xl font-bold text-gray-900">{dashboard.pendingCount}</p>
              <p id="Billing.dashboard.pending.total" className="mt-1 text-xs text-gray-500">{formatMoney(dashboard.pendingTotal)}</p>
            </Card>
          </div>

          <Card id="Billing.revenue.chart" className="mt-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 id="Billing.revenue.chart.title" className="text-sm font-semibold text-gray-700">
                Chiffre d'affaires facturé
              </h4>
              <Select id="Billing.revenue.year" className="w-auto" value={revenueYear} onChange={(e) => setRevenueYear(Number(e.target.value))}>
                {revenue.availableYears.map((year) => (
                  <option key={year} value={year}>{year}</option>
                ))}
              </Select>
            </div>
            <div className="mt-4 flex h-48 items-stretch gap-2">
              {revenue.monthly.map((entry) => {
                const heightPct = revenue.max > 0 ? (entry.total / revenue.max) * cappedScale : 0
                return (
                  <div key={entry.month} className="flex flex-1 flex-col items-center gap-1">
                    <div className="relative flex w-full flex-1 items-end">
                      <div
                        id={`Billing.revenue.month.${entry.month}`}
                        title={formatMoney(entry.total)}
                        className="w-full rounded-t bg-brand-500"
                        style={{ height: `${heightPct}%`, minHeight: entry.total > 0 ? '2px' : '0' }}
                      />
                      <span
                        id={`Billing.revenue.month.${entry.month}.amount`}
                        className="absolute inset-x-0 text-center text-[10px] font-medium text-gray-600"
                        style={{ bottom: `calc(${heightPct}% + 2px)` }}
                      >
                        {formatMoney(entry.total)}
                      </span>
                    </div>
                    <span id={`Billing.revenue.month.${entry.month}.label`} className="text-[10px] text-gray-500">
                      {monthShort(entry.month)}
                    </span>
                  </div>
                )
              })}
            </div>
            <div className="mt-4 flex items-center gap-3">
              <label id="Billing.revenue.scale.label" htmlFor="Billing.revenue.scale" className="text-sm font-medium text-gray-700">
                Échelle
              </label>
              <input
                id="Billing.revenue.scale"
                type="range"
                min={25}
                max={200}
                step={5}
                value={chartScale}
                onChange={(e) => setChartScale(Number(e.target.value))}
                className="h-2 flex-1 cursor-pointer accent-brand-500"
              />
              <span id="Billing.revenue.scale.value" className="w-12 text-right text-xs text-gray-500">{chartScale}%</span>
            </div>
            {revenue.yearly.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-4 text-sm text-gray-600">
                {revenue.yearly.map((entry) => (
                  <span id={`Billing.revenue.year.${entry.year}`} key={entry.year}>
                    {entry.year} : <strong className="text-gray-900">{formatMoney(entry.total)}</strong>
                  </span>
                ))}
              </div>
            )}
          </Card>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={[form.type === 'QUOTE' ? 'Nouveau devis' : 'Nouvelle facture',
          missionMode === 'FREE' ? (formClient?.name ?? form.missionLabel) : selectedMission?.project?.name,
        ].filter(Boolean).join(' - ')}
        size="2xl"
      >
        <form id="Billing.form" onSubmit={handleSubmit} className="space-y-3">
          {formError && <p id="Billing.formError" className="text-red-600 text-sm">{formError}</p>}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Field label="Type">
              <Select id="Billing.form.type" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value as BillingDocumentType })}>
                <option value="QUOTE">Devis</option>
                <option value="INVOICE">Facture</option>
              </Select>
            </Field>
            <Field label="Statut">
              <span id="Billing.form.status" className="block py-2 text-sm font-medium text-gray-900">Brouillon</span>
            </Field>
            <Field label="TVA %">
              <PositifInput id="Billing.form.vat" min="0" max="100" step="0.01" value={form.vatRate} onChange={(vatRate) => setForm({ ...form, vatRate })} />
            </Field>
            <Field label={form.discountType === 'PERCENT' ? 'Remise (%)' : 'Remise (montant)'}>
              <div id="Billing.form.discountType" className="mb-1 flex gap-3 text-xs text-gray-700">
                <label id="Billing.form.discountType.percent.label" className="flex items-center gap-1">
                  <input
                    id="Billing.form.discountType.percent"
                    type="radio"
                    name="Billing.form.discountType"
                    checked={form.discountType === 'PERCENT'}
                    onChange={() => setForm({ ...form, discountType: 'PERCENT' })}
                  />
                  Pourcentage
                </label>
                <label id="Billing.form.discountType.amount.label" className="flex items-center gap-1">
                  <input
                    id="Billing.form.discountType.amount"
                    type="radio"
                    name="Billing.form.discountType"
                    checked={form.discountType === 'AMOUNT'}
                    onChange={() => setForm({ ...form, discountType: 'AMOUNT' })}
                  />
                  Montant
                </label>
              </div>
              <PositifInput
                id="Billing.form.discount"
                min="0"
                max={form.discountType === 'PERCENT' ? '100' : undefined}
                step="0.01"
                value={form.discount}
                onChange={(discount) => setForm({ ...form, discount })}
              />
            </Field>
          </div>
          <div className="space-y-2">
            <span id="Billing.form.missionMode.label" className="block text-sm font-medium text-gray-700">Mission</span>
            <div className="flex flex-wrap gap-4 text-sm text-gray-700">
              <label id="Billing.form.missionMode.list" className="flex items-center gap-2">
                <input
                  id="Billing.form.missionMode.list.input"
                  type="radio"
                  name="Billing.form.missionMode"
                  checked={missionMode === 'LIST'}
                  onChange={() => setMissionMode('LIST')}
                />
                Liste des missions
              </label>
              <label id="Billing.form.missionMode.free" className="flex items-center gap-2">
                <input
                  id="Billing.form.missionMode.free.input"
                  type="radio"
                  name="Billing.form.missionMode"
                  checked={missionMode === 'FREE'}
                  onChange={() => setMissionMode('FREE')}
                />
                Saisie libre
              </label>
            </div>
            {missionMode === 'LIST' ? (
              <Field label="Mission" id="Billing.form.activity.label">
                <Select id="Billing.form.activity" value={form.activityId} onChange={(e) => setForm({ ...form, activityId: e.target.value })}>
                  <option value="">—</option>
                  {missionActivities.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </Select>
              </Field>
            ) : (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Field label="Mission" id="Billing.form.missionLabel.label">
                  <Textarea
                    id="Billing.form.missionLabel"
                    rows={2}
                    value={form.missionLabel}
                    onChange={(e) => setForm({ ...form, missionLabel: e.target.value })}
                  />
                </Field>
                <Field label="Client" id="Billing.form.client.label">
                  <Select id="Billing.form.client" value={form.clientId} onChange={(e) => setForm({ ...form, clientId: e.target.value })}>
                    <option value="">—</option>
                    {(clients ?? []).map((c) => (
                      <option key={c.id} id={`Billing.form.client.option.${c.id}`} value={c.id}>{c.name}</option>
                    ))}
                  </Select>
                </Field>
              </div>
            )}
            {formClient && (
              <div id="Billing.form.clientInfo" className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700">
                <p id="Billing.form.clientInfo.name" className="font-semibold">{formClient.name}</p>
                {formClient.address && <p id="Billing.form.clientInfo.address">{formClient.address}</p>}
                {formClient.contactPhone && <p id="Billing.form.clientInfo.phone">{formClient.contactPhone}</p>}
                {formClient.contactEmail && <p id="Billing.form.clientInfo.email">{formClient.contactEmail}</p>}
              </div>
            )}
          </div>
          <div className="space-y-2">
            <label className="block text-sm font-medium text-gray-700">Lignes</label>
            <div className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-2 text-sm font-medium text-gray-700">
              <label className="col-span-1 block text-sm font-medium text-gray-700">#</label>
              <label className="col-span-5 block text-sm font-medium text-gray-700">Description</label>
              <div className="col-span-3 flex items-center gap-1 text-sm font-medium text-gray-700">
                <span id="Billing.form.col.qty">Qté</span>
                <ValidationFlag id="Billing.form.col.qty" valid={formQuantityFlag} title="Quantité invalide" showValid={false} />
              </div>
              <div className="col-span-3 flex items-center gap-1 text-sm font-medium text-gray-700">
                <span id="Billing.form.col.price">Prix HT</span>
                <ValidationFlag id="Billing.form.col.price" valid={formPriceFlag} title="Prix unitaire invalide" showValid={false} />
              </div>
              <label className="col-span-5 block text-right text-sm font-medium text-gray-700">Total ligne</label>
              <label className="col-span-1 block text-sm font-medium text-gray-700"></label>
            </div>
            {formLines.map((l, idx) => (
              <div key={idx} className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-2">
                <div className="col-span-1 flex items-center text-sm">{idx + 1}</div>
                <div className="col-span-5">
                  <Textarea id={`Billing.form.line.${idx}.desc`} rows={2} value={l.description} onChange={(e) => {
                    const next = [...formLines]; next[idx] = { ...l, description: e.target.value }; setFormLines(next)
                  }} />
                </div>
                <div className="col-span-3">
                  <PositifInput
                    id={`Billing.form.line.${idx}.qty`}
                    min="0.01"
                    step="any"
                    value={l.quantity}
                    onChange={(quantity) => setFormLines((prev) =>
                      prev.map((line, i) => (i === idx ? { ...line, quantity } : line)))}
                    onValidityChange={(quantityValid) => setFormLines((prev) =>
                      prev.map((line, i) => (i === idx ? { ...line, quantityValid } : line)))}
                  />
                </div>
                <div className="col-span-3">
                  <StrictPositifInput
                    id={`Billing.form.line.${idx}.price`}
                    min="0"
                    step="0.01"
                    value={l.unitPrice}
                    onChange={(unitPrice) => setFormLines((prev) =>
                      prev.map((line, i) => (i === idx ? { ...line, unitPrice } : line)))}
                    onValidityChange={(priceValid) => setFormLines((prev) =>
                      prev.map((line, i) => (i === idx ? { ...line, priceValid } : line)))}
                  />
                </div>
                <div className="col-span-5 flex items-center justify-end text-sm">
                  {formatMoney((Number(l.quantity) || 0) * (Number(l.unitPrice) || 0))}
                </div>
                <div className="col-span-1 flex items-center">
                  <IconButton type="button" icon="delete" variant="danger" label="Supprimer la ligne" id={`Billing.form.line.${idx}.remove`} onClick={async () => { if (await dialog.confirm('Supprimer cette ligne ?')) setFormLines(formLines.filter((_, i) => i !== idx)) }} />
                </div>
              </div>
            ))}
          </div>
          <IconButton type="button" icon="add" variant="new" label="Ajouter une ligne" id="Billing.form.addLine" onClick={() => setFormLines([...formLines, { description: '', quantity: '1', unitPrice: '0' }])} />
          <div className="mt-4 flex flex-col items-end gap-1 text-sm font-semibold">
            {(() => {
              const sub = formLines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0)
              const discount = Number(form.discount) || 0
              const ht = form.discountType === 'AMOUNT'
                ? Math.max(0, sub - discount)
                : Math.max(0, sub * (1 - discount / 100))
              const ttc = ht * (1 + (Number(form.vatRate) || 0) / 100)
              return (
                <table id="Billing.form.totals" className="mt-4 ml-auto text-sm">
                  <tbody>
                    <tr id="Billing.form.totalHt.row">
                      <th id="Billing.form.totalHt.label" className="py-0.5 pr-6 text-right font-medium text-gray-700">Total HT</th>
                      <td id="Billing.form.totalHt" className="py-0.5 text-right font-semibold">{formatMoney(ht)}</td>
                    </tr>
                    <tr id="Billing.form.totalTtc.row">
                      <th id="Billing.form.totalTtc.label" className="py-0.5 pr-6 text-right font-medium text-gray-700">Total TTC</th>
                      <td id="Billing.form.totalTtc" className="py-0.5 text-right font-semibold">{formatMoney(ttc)}</td>
                    </tr>
                  </tbody>
                </table>
              )
            })()}
          </div>
          <Field label="Notes">
            <Textarea id="Billing.form.notes" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </Field>
          <div className="flex justify-end gap-2">
            <IconButton icon="cancel" variant="neutral" label="Annuler" id="Billing.form.cancel" onClick={() => setModalOpen(false)} />
            <IconButton icon="save" variant="primary" label="Créer" id="Billing.form.submit" type="submit" loading={submitting} disabled={submitting} />
          </div>
        </form>
      </Modal>

      <Modal open={!!viewing} onClose={() => setViewing(null)} title={viewing ? viewing.title ?? [`${viewing.type === "QUOTE" ? "Devis" : "Facture"} - ${viewing.number}`, viewing.projectName, viewing.clientName, viewing.location].filter(Boolean).join(' - ') : "Document"} size="2xl">
        {viewing && (
          <div className="space-y-3">
            {viewError && <p id="Billing.viewError" className="text-red-600 text-sm">{viewError}</p>}
            <div className="grid grid-cols-3 gap-2">
              <Field label="Statut">
                <span id="Billing.view.status" className="block py-2 text-sm font-semibold text-gray-900">
                  {BILLING_STATUS_LABELS[editStatus]}
                </span>
              </Field>
              <Field label="TVA %">
                <PositifInput id="Billing.view.vat" min="0" max="100" step="0.01" value={editVat} disabled={locked} onChange={setEditVat} />
              </Field>
              <Field label={editDiscountType === 'PERCENT' ? 'Remise (%)' : 'Remise (montant)'}>
                <div id="Billing.view.discountType" className="mb-1 flex gap-3 text-xs text-gray-700">
                  <label id="Billing.view.discountType.percent.label" className="flex items-center gap-1">
                    <input
                      id="Billing.view.discountType.percent"
                      type="radio"
                      name="Billing.view.discountType"
                      checked={editDiscountType === 'PERCENT'}
                      disabled={locked}
                      onChange={() => setEditDiscountType('PERCENT')}
                    />
                    Pourcentage
                  </label>
                  <label id="Billing.view.discountType.amount.label" className="flex items-center gap-1">
                    <input
                      id="Billing.view.discountType.amount"
                      type="radio"
                      name="Billing.view.discountType"
                      checked={editDiscountType === 'AMOUNT'}
                      disabled={locked}
                      onChange={() => setEditDiscountType('AMOUNT')}
                    />
                    Montant
                  </label>
                </div>
                <PositifInput
                  id="Billing.view.discount"
                  min="0"
                  max={editDiscountType === 'PERCENT' ? '100' : undefined}
                  step="0.01"
                  value={editDiscount}
                  disabled={locked}
                  onChange={setEditDiscount}
                />
              </Field>
            </div>
            {(viewing.status === 'REJECTED' || viewing.status === 'CANCELLED') && viewing.rejectionComment && (
              <div id="Billing.view.rejection" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
                <p id="Billing.view.rejection.title" className="font-medium">
                  {viewing.status === 'CANCELLED' ? 'Motif de l’annulation' : 'Motif du rejet'}
                </p>
                <p id="Billing.view.rejection.comment">{viewing.rejectionComment}</p>
              </div>
            )}
            <Field label="Mission" id="Billing.view.activity.label">
              <Select id="Billing.view.activity" value={editActivityId} disabled={locked} onChange={(e) => setEditActivityId(e.target.value)}>
                <option value="">—</option>
                {missionActivities.map((a) => (
                  <option key={a.id} value={a.id}>{a.name}</option>
                ))}
              </Select>
            </Field>
            {viewing.missionLabel && (
              <p id="Billing.view.missionLabel" className="text-sm text-gray-700">
                Mission : {viewing.missionLabel}
              </p>
            )}
            {(viewing.clientName || viewing.clientAddress || viewing.clientPhone || viewing.clientEmail) && (
              <div id="Billing.view.clientInfo" className="rounded-lg border border-gray-200 bg-gray-50 p-3 text-sm text-gray-700">
                <p id="Billing.view.clientInfo.name" className="font-semibold">{viewing.clientName ?? '—'}</p>
                {viewing.clientAddress && <p id="Billing.view.clientInfo.address">{viewing.clientAddress}</p>}
                {viewing.clientPhone && <p id="Billing.view.clientInfo.phone">{viewing.clientPhone}</p>}
                {viewing.clientEmail && <p id="Billing.view.clientInfo.email">{viewing.clientEmail}</p>}
              </div>
            )}
            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Lignes</label>
              {editLines.length > 0 && (
                <div className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-2 text-sm font-medium text-gray-700">
                  <label className="col-span-1 block text-sm font-medium text-gray-700">#</label>
                  <label className="col-span-5 block text-sm font-medium text-gray-700">Description</label>
                  <div className="col-span-3 flex items-center gap-1 text-sm font-medium text-gray-700">
                    <span id="Billing.view.col.qty">Qté</span>
                    <ValidationFlag id="Billing.view.col.qty" valid={editQuantityFlag} title="Quantité invalide" showValid={false} />
                  </div>
                  <div className="col-span-3 flex items-center gap-1 text-sm font-medium text-gray-700">
                    <span id="Billing.view.col.price">Prix HT</span>
                    <ValidationFlag id="Billing.view.col.price" valid={editPriceFlag} title="Prix unitaire invalide" showValid={false} />
                  </div>
                  <label className="col-span-5 block text-right text-sm font-medium text-gray-700">Total ligne</label>
                  <label className="col-span-1 block text-sm font-medium text-gray-700"></label>
                </div>
              )}
              {editLines.map((l, idx) => (
                <div key={idx} className="grid grid-cols-[repeat(18,minmax(0,1fr))] gap-2">
                  <div className="col-span-1 flex items-center text-sm">{idx + 1}</div>
                  <div className="col-span-5">
                    <Textarea id={`Billing.view.line.${idx}.desc`} rows={2} value={l.description} disabled={locked} onChange={(e) => {
                      const next = [...editLines]; next[idx] = { ...l, description: e.target.value }; setEditLines(next)
                    }} />
                  </div>
                  <div className="col-span-3">
                    <PositifInput
                      id={`Billing.view.line.${idx}.qty`}
                      min="0.01"
                      step="any"
                      value={l.quantity}
                      disabled={locked}
                      onChange={(quantity) => setEditLines((prev) =>
                        prev.map((line, i) => (i === idx ? { ...line, quantity } : line)))}
                      onValidityChange={(quantityValid) => setEditLines((prev) =>
                        prev.map((line, i) => (i === idx ? { ...line, quantityValid } : line)))}
                    />
                  </div>
                  <div className="col-span-3">
                    <StrictPositifInput
                      id={`Billing.view.line.${idx}.price`}
                      min="0"
                      step="0.01"
                      value={l.unitPrice}
                      disabled={locked}
                      onChange={(unitPrice) => setEditLines((prev) =>
                        prev.map((line, i) => (i === idx ? { ...line, unitPrice } : line)))}
                      onValidityChange={(priceValid) => setEditLines((prev) =>
                        prev.map((line, i) => (i === idx ? { ...line, priceValid } : line)))}
                    />
                  </div>
                  <div className="col-span-5 flex items-center justify-end text-sm">
                    {formatMoney((Number(l.quantity) || 0) * (Number(l.unitPrice) || 0))}
                  </div>
                  <div className="col-span-1 flex items-center">
                    {!locked && (
                      <IconButton type="button" icon="delete" variant="danger" label="Supprimer la ligne" id={`Billing.view.line.${idx}.remove`} onClick={async () => { if (await dialog.confirm('Supprimer cette ligne ?')) setEditLines(editLines.filter((_, i) => i !== idx)) }} />
                    )}
                  </div>
                </div>
              ))}
              {!locked && (
                <IconButton type="button" icon="add" variant="new" label="Ajouter une ligne" id="Billing.view.addLine" onClick={() => setEditLines([...editLines, { description: '', quantity: '1', unitPrice: '0' }])} />
              )}
              {editLines.length > 0 && (
                <div className="mt-4 flex flex-col items-end gap-1 text-sm font-semibold">
                  {(() => {
                    const sub = editLines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unitPrice) || 0), 0)
                    const discount = Number(editDiscount) || 0
                    const ht = editDiscountType === 'AMOUNT'
                      ? Math.max(0, sub - discount)
                      : Math.max(0, sub * (1 - discount / 100))
                    const ttc = ht * (1 + (Number(editVat) || 0) / 100)
                    return (
                      <table id="Billing.view.totals" className="mt-4 ml-auto text-sm">
                        <tbody>
                          <tr id="Billing.view.totalHt.row">
                            <th id="Billing.view.totalHt.label" className="py-0.5 pr-6 text-right font-medium text-gray-700">Total HT</th>
                            <td id="Billing.view.totalHt" className="py-0.5 text-right font-semibold">{formatMoney(ht)}</td>
                          </tr>
                          <tr id="Billing.view.totalTtc.row">
                            <th id="Billing.view.totalTtc.label" className="py-0.5 pr-6 text-right font-medium text-gray-700">Total TTC</th>
                            <td id="Billing.view.totalTtc" className="py-0.5 text-right font-semibold">{formatMoney(ttc)}</td>
                          </tr>
                        </tbody>
                      </table>
                    )
                  })()}
                </div>
              )}
            </div>
            <Field label="Notes">
              <Textarea id="Billing.view.notes" value={editNotes} disabled={locked} onChange={(e) => setEditNotes(e.target.value)} />
            </Field>
            <div id="Billing.view.sendHistory" className="rounded-lg border border-gray-200 p-3 text-sm">
              <div className="flex items-center justify-between">
                <span id="Billing.view.sendHistory.title" className="font-medium text-gray-700">Historique des envois</span>
                <span id="Billing.view.sendHistory.count" className="text-xs text-gray-500">{viewing.sendCount} envoi(s)</span>
              </div>
              {viewing.sentToClientAt && (
                <p id="Billing.view.sendHistory.last" className="mt-1 text-xs text-gray-500">
                  Dernier envoi : {formatDateTime(viewing.sentToClientAt)}
                </p>
              )}
              <ul className="mt-2 space-y-1">
                {sendHistory.map((entry) => (
                  <li id={`Billing.view.sendHistory.${entry.id}`} key={entry.id} className="text-xs text-gray-600">
                    {formatDateTime(entry.sentAt)} — {entry.recipient}
                    {entry.subject ? ` — ${entry.subject}` : ''}
                  </li>
                ))}
                {sendHistory.length === 0 && (
                  <li id="Billing.view.sendHistory.empty" className="text-xs text-gray-400">Aucun envoi</li>
                )}
              </ul>
            </div>
            <div id="Billing.view.history" className="rounded-lg border border-gray-200 p-3 text-sm">
              <div className="flex items-center justify-between">
                <span id="Billing.view.history.title" className="font-medium text-gray-700">Historique du document</span>
                <span id="Billing.view.history.count" className="text-xs text-gray-500">{viewing.history.length} événement(s)</span>
              </div>
              <ul className="mt-2 space-y-1">
                {viewing.history.map((entry, index) => (
                  <li
                    key={entry.id ?? `${entry.event}-${index}`}
                    id={entry.id != null ? `Billing.view.history.${entry.id}` : `Billing.view.history.${index}`}
                    className="text-xs text-gray-600"
                  >
                    {formatDateTime(entry.createdAt)} — {WORKFLOW_EVENT_LABELS[entry.event] ?? entry.event}
                    {entry.actor ? ` — ${entry.actor}` : ''}
                    {entry.comment ? ` — ${entry.comment}` : ''}
                  </li>
                ))}
                {viewing.history.length === 0 && (
                  <li id="Billing.view.history.empty" className="text-xs text-gray-400">Aucun événement</li>
                )}
              </ul>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                {viewing.type === 'QUOTE' && viewing.generatedInvoiceId != null && (
                  <Button type="button" id="Billing.view.openInvoice" variant="neutral" onClick={() => void openLinked(viewing.generatedInvoiceId as number)}>
                    Voir la facture
                  </Button>
                )}
                {viewing.type === 'INVOICE' && viewing.parentQuoteId != null && (
                  <Button type="button" id="Billing.view.openQuote" variant="neutral" onClick={() => void openLinked(viewing.parentQuoteId as number)}>
                    Voir le devis parent
                  </Button>
                )}
                {viewing.duplicatedFromId != null && (
                  <Button type="button" id="Billing.view.openMother" variant="neutral" onClick={() => void openLinked(viewing.duplicatedFromId as number)}>
                    {viewing.type === 'INVOICE'
                      ? viewing.status === 'CREDIT_NOTE' ? 'Voir la facture annulée parente' : 'Voir la facture mère'
                      : "Voir le devis d'origine"}
                  </Button>
                )}
                {viewing.duplicatedToId != null && (
                  <Button type="button" id="Billing.view.openDuplicate" variant="neutral" onClick={() => void openLinked(viewing.duplicatedToId as number)}>
                    {viewing.type === 'INVOICE'
                      ? viewing.status === 'CANCELLED' ? "Voir l'avoir" : 'Voir la facture dupliquée'
                      : 'Voir la copie'}
                  </Button>
                )}
                {viewing.type === 'QUOTE' && canEdit && viewing.status === 'VALIDATED' && viewing.generatedInvoiceId == null && (
                  <Button type="button" id="Billing.view.convert" onClick={() => handleConvertToInvoice(viewing)}>Créer une facture</Button>
                )}
                {viewing.type === 'INVOICE' && canEdit && viewing.sentToClientAt != null
                  && viewing.status !== 'CANCELLED' && (
                  <Button
                    type="button"
                    id="Billing.view.payment"
                    variant="green"
                    disabled={isPaidTotally}
                    onClick={() => void handleRecordPayment(viewing)}
                  >
                    Encaisser
                  </Button>
                )}
                {viewing.type === 'INVOICE' && canEdit && viewing.sentToClientAt != null
                  && viewing.status !== 'PAID' && viewing.status !== 'CANCELLED'
                  && viewing.status !== 'CREDIT_NOTE' && (
                  <Button type="button" id="Billing.view.cancelInvoice" variant="danger" onClick={() => void handleCancelInvoice(viewing)}>
                    Annuler la facture
                  </Button>
                )}
              </div>
              <div className="flex flex-wrap gap-2 ml-auto">
                {viewing.status !== 'CANCELLED' && (
                  <IconButton icon="send" variant="primary" label="Envoyer par email" id="Billing.view.send" disabled={locked} onClick={() => openSend(viewing)} />
                )}
                {canEdit && viewing.type === 'QUOTE' && (
                  <IconButton icon="copy" variant="neutral" label="Dupliquer" id="Billing.view.duplicate" onClick={() => void handleDuplicate(viewing)} />
                )}
                {canEdit && viewing.type === 'INVOICE' && viewing.status === 'CANCELLED'
                  && viewing.duplicatedToId == null && (
                  <IconButton icon="copy" variant="neutral" label="Avoir" id="Billing.view.duplicate" onClick={() => void handleDuplicate(viewing)} />
                )}
                {canEdit && viewing.type === 'QUOTE' && viewing.generatedInvoiceId == null && !locked && (
                  <IconButton icon="delete" variant="danger" label="Supprimer" id="Billing.view.delete" onClick={() => handleDelete(viewing)} />
                )}
                <IconButton icon="cancel" variant="neutral" label="Annuler" id="Billing.view.cancel" onClick={() => setViewing(null)} />
                {canEdit && !locked && (
                  <IconButton icon="save" variant="primary" label="Enregistrer" id="Billing.view.save" onClick={handleViewSave} loading={viewSaving} disabled={viewSaving} />
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!sendDoc} onClose={closeSend} title="Confirmer l'envoi par email" size="2xl">
        {sendDoc && sendPreview && (
          <div className="space-y-3">
            <Field label="Email du client" id="Billing.send.recipient.label">
              <Input id="Billing.send.recipient" value={sendPreview.recipient} readOnly />
            </Field>
            <Field label="Objet" id="Billing.send.subject.label">
              <Input id="Billing.send.subject" value={sendSubject} onChange={(e) => setSendSubject(e.target.value)} />
            </Field>
            <Field label="Corps du mail" id="Billing.send.body.label">
              <RichTextArea id="Billing.send.body" value={sendBody} onChange={setSendBody} />
            </Field>
            <div>
              <p id="Billing.send.preview.label" className="mb-1 text-sm font-medium text-gray-700">Aperçu du PDF</p>
              {sendPdfUrl && (
                <iframe id="Billing.send.preview" src={sendPdfUrl} title="Aperçu du PDF" className="h-80 w-full rounded border border-gray-200" />
              )}
            </div>
            <div className="flex justify-end gap-2">
              <IconButton icon="cancel" variant="neutral" label="Annuler" id="Billing.send.cancel" onClick={closeSend} />
              <IconButton icon="send" variant="primary" label="Envoyer" id="Billing.send.confirm" onClick={confirmSend} loading={sending} disabled={sending} />
            </div>
          </div>
        )}
      </Modal>

      <Modal
        open={!!result}
        onClose={() => setResult(null)}
        title={result?.kind === 'invoice' ? 'Facture créée' : 'Document dupliqué'}
        titleId="Billing.result.title"
        size="md"
      >
        {result && (
          <div className="space-y-4">
            <p id="Billing.result.message" className="text-sm text-gray-700">
              {result.kind === 'invoice'
                ? `La facture ${result.doc.number} a été créée depuis le devis.`
                : `Le document ${result.doc.number} a été dupliqué.`}
            </p>
            <label id="Billing.result.switch.wrapper" className="flex items-center gap-2 text-sm text-gray-700">
              <input
                id="Billing.result.switch"
                type="checkbox"
                checked={switchToResult}
                onChange={(e) => setSwitchToResult(e.target.checked)}
              />
              {result.kind === 'invoice'
                ? 'Basculer vers la nouvelle facture'
                : 'Basculer vers le document dupliqué'}
            </label>
            <div className="flex justify-end gap-2">
              <Button type="button" id="Billing.result.close" variant="neutral" onClick={() => setResult(null)}>Rester</Button>
              <Button type="button" id="Billing.result.confirm" onClick={handleResultConfirm}>Continuer</Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}