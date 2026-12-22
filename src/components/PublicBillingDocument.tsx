import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ApiError } from '../api/client'
import { publicBillingApi } from '../api/billing'
import { BILLING_STATUS_LABELS } from '../lib/billingStatus'
import { formatDate, formatMoney } from '../lib/format'
import { Badge, ErrorBlock, LoadingBlock, Modal, PageHeader } from './data'
import { Button, Card, Field, Input, Textarea } from './ui'
import { dialog } from './dialog'
import type { PublicBillingDto } from '../api/types'

/**
 * Page publique d'un devis/facture : le client accède via le lien sécurisé (jeton 256 bits
 * à durée limitée) puis valide, rejette ou paie le document. Aucun code statique.
 */
export function PublicBillingDocument({
  idPrefix,
  kind,
  accessTitle,
}: {
  idPrefix: string
  kind: 'QUOTE' | 'INVOICE'
  accessTitle: string
}) {
  const { token = '' } = useParams<{ token: string }>()
  const [data, setData] = useState<PublicBillingDto | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [pendingAction, setPendingAction] = useState<'validate' | 'reject' | null>(null)
  const [codeSent, setCodeSent] = useState(false)
  const [code, setCode] = useState('')
  const [comment, setComment] = useState('')
  const [verifyError, setVerifyError] = useState<string | null>(null)
  const [countdown, setCountdown] = useState(0)
  const [sendingCode, setSendingCode] = useState(false)
  const [submittingCode, setSubmittingCode] = useState(false)
  const [paying, setPaying] = useState(false)

  useEffect(() => {
    let cancelled = false
    if (!token) {
      setError('Document introuvable.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    publicBillingApi.get(token)
      .then((document) => {
        if (!cancelled) setData(document)
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Document introuvable.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [token])

  async function openPdf() {
    try {
      const url = await publicBillingApi.pdfUrl(token)
      window.open(url, '_blank', 'noopener')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'PDF indisponible.')
    }
  }

  useEffect(() => {
    if (countdown <= 0) return
    const timer = window.setTimeout(() => setCountdown((value) => value - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [countdown])

  function openVerification(action: 'validate' | 'reject') {
    setPendingAction(action)
    setCodeSent(false)
    setCode('')
    setComment('')
    setVerifyError(null)
    setCountdown(0)
  }

  function closeVerification() {
    setPendingAction(null)
    setCodeSent(false)
    setCode('')
    setComment('')
    setVerifyError(null)
    setCountdown(0)
  }

  async function sendCode() {
    setSendingCode(true)
    setVerifyError(null)
    try {
      const result = await publicBillingApi.requestCode(token)
      setCodeSent(true)
      setCountdown(result?.resendAfterSeconds || 60)
    } catch (err) {
      setVerifyError(err instanceof ApiError ? err.message : 'Envoi du code impossible.')
    } finally {
      setSendingCode(false)
    }
  }

  async function submitCode() {
    if (!pendingAction) return
    if (pendingAction === 'reject' && comment.trim() === '') {
      setVerifyError('Le commentaire de rejet est obligatoire.')
      return
    }
    if (code.trim() === '') {
      setVerifyError('Saisissez le code reçu par e-mail.')
      return
    }
    setSubmittingCode(true)
    setVerifyError(null)
    try {
      const updated = pendingAction === 'validate'
        ? await publicBillingApi.validate(token, code.trim())
        : await publicBillingApi.reject(token, comment.trim(), code.trim())
      setData(updated)
      dialog.success(pendingAction === 'validate' ? 'Document validé.' : 'Document rejeté.')
      closeVerification()
    } catch (err) {
      setVerifyError(err instanceof ApiError ? err.message : 'Opération impossible.')
    } finally {
      setSubmittingCode(false)
    }
  }

  async function payInvoice() {
    setPaying(true)
    setError(null)
    try {
      const updated = await publicBillingApi.pay(token)
      setData(updated)
      dialog.success('Facture payée.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Paiement impossible.')
    } finally {
      setPaying(false)
    }
  }

  if (loading) {
    return <div className="mx-auto max-w-3xl p-6"><LoadingBlock /></div>
  }
  if (error || !data) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <PageHeader title={accessTitle} titleId={`${idPrefix}.title`} />
        <ErrorBlock id={`${idPrefix}.error`} message={error ?? 'Document introuvable.'} />
      </div>
    )
  }

  const closed = ['PAID', 'CANCELLED', 'CREDIT_NOTE', 'PARTIALLY_PAID', 'OVERDUE'].includes(data.status)
  const isCreditNote = data.status === 'CREDIT_NOTE'
  const displayAmount = (value: number) => (isCreditNote ? Math.abs(value) : value)
  const canValidate = kind === 'QUOTE' && !closed && data.status !== 'VALIDATED' && data.status !== 'REJECTED'
  const canReject = kind === 'QUOTE' && !closed && data.status !== 'REJECTED' && data.status !== 'VALIDATED'
  const canPay = kind === 'INVOICE' && !['PAID', 'CANCELLED', 'CREDIT_NOTE'].includes(data.status)

  return (
    <div className="mx-auto max-w-3xl p-6">
      <PageHeader
        title={data.title ?? `${data.status === 'CREDIT_NOTE' ? 'Avoir' : kind === 'QUOTE' ? 'Devis' : 'Facture'} ${data.number}`}
        titleId={`${idPrefix}.documentTitle`}
        subtitle={data.clientName ?? undefined}
      />
      <Card id={`${idPrefix}.card`} className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="flex flex-wrap items-center gap-3 text-sm text-gray-600">
            <span id={`${idPrefix}.number`}>{data.number}</span>
            <span id={`${idPrefix}.issueDate`}>Date : {formatDate(data.issueDate)}</span>
          </span>
          <Badge
            id={`${idPrefix}.status`}
            kind={
              data.status === 'VALIDATED'
                ? 'info'
                : data.status === 'REJECTED'
                  ? 'error'
                  : data.status === 'PAID'
                    ? 'success'
                    : 'muted'
            }
          >
            {BILLING_STATUS_LABELS[data.status]}
          </Badge>
        </div>

        <table className="mt-4 w-full text-sm">
          <thead>
            <tr className="border-b border-gray-200 text-left text-gray-500">
              <th id={`${idPrefix}.col.description`} className="py-2">Description</th>
              <th id={`${idPrefix}.col.quantity`} className="py-2 text-right">Qté</th>
              <th id={`${idPrefix}.col.unitPrice`} className="py-2 text-right">Prix HT</th>
              <th id={`${idPrefix}.col.amount`} className="py-2 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {data.lines.map((line, index) => (
              <tr key={line.id ?? index} id={`${idPrefix}.line.${index}`} className="border-b border-gray-100">
                <td id={`${idPrefix}.line.${index}.description`} className="py-2">{line.description}</td>
                <td id={`${idPrefix}.line.${index}.quantity`} className="py-2 text-right">{line.quantity}</td>
                <td id={`${idPrefix}.line.${index}.unitPrice`} className="py-2 text-right">{formatMoney(line.unitPrice, data.currency)}</td>
                <td id={`${idPrefix}.line.${index}.amount`} className="py-2 text-right">{formatMoney(displayAmount(line.amount), data.currency)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex flex-col items-end gap-1 text-sm text-gray-700">
          {data.discount > 0 && (
            <span id={`${idPrefix}.discount`}>
              Remise : {data.discountType === 'AMOUNT' ? formatMoney(displayAmount(data.discount), data.currency) : `${data.discount} %`}
            </span>
          )}
          <span id={`${idPrefix}.totalHt`}>Total HT : {formatMoney(displayAmount(data.totalHt), data.currency)}</span>
          <span id={`${idPrefix}.vatRate`}>TVA : {data.vatRate} %</span>
          <span id={`${idPrefix}.totalTtc`} className="text-lg font-semibold text-gray-900">
            Total TTC : {formatMoney(displayAmount(data.totalTtc), data.currency)}
          </span>
        </div>

        {data.status === 'VALIDATED' && (
          <p id={`${idPrefix}.validatedNotice`} className="mt-4 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
            {kind === 'QUOTE'
              ? 'Devis validé : votre conseiller peut maintenant générer la facture.'
              : 'Facture validée : vous pouvez maintenant la régler.'}
          </p>
        )}
        {kind === 'QUOTE' && data.validityDays > 0 && (
          <p id={`${idPrefix}.validity`} className="mt-3 text-sm text-gray-600">
            Devis valable {data.validityDays} jours à compter de sa date d'émission.
          </p>
        )}
        {kind === 'INVOICE' && data.publicTokenExpiresAt && (
          <p id={`${idPrefix}.accessUntil`} className="mt-3 text-sm text-gray-600">
            {data.status === 'CREDIT_NOTE' ? 'Avoir' : 'Facture'} accessible jusqu'au {formatDate(data.publicTokenExpiresAt)}.
          </p>
        )}
        {(data.status === 'REJECTED' || data.status === 'CANCELLED') && (
          <div id={`${idPrefix}.rejectedNotice`} className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <p>
              {data.status === 'CANCELLED'
                ? kind === 'QUOTE' ? 'Devis annulé.' : 'Facture annulée.'
                : kind === 'QUOTE' ? 'Devis rejeté.' : 'Facture rejetée.'}
            </p>
            {data.rejectionComment && (
              <p id={`${idPrefix}.rejectionComment`} className="mt-1">
                Motif : {data.rejectionComment}
              </p>
            )}
          </div>
        )}
        {error && <ErrorBlock id={`${idPrefix}.actionError`} message={error} />}

        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button
            id={`${idPrefix}.pdf`}
            variant="neutral"
            disabled={submittingCode}
            onClick={() => void openPdf()}
          >
            {kind === 'INVOICE' ? 'Télécharger la facture' : 'Télécharger le PDF'}
          </Button>
          {canPay && (
            <Button
              id={`${idPrefix}.pay`}
              variant="green"
              disabled={paying || submittingCode}
              onClick={() => void payInvoice()}
            >
              Payer
            </Button>
          )}
          {canValidate && (
            <Button
              id={`${idPrefix}.validate`}
              variant="green"
              disabled={submittingCode}
              onClick={() => openVerification('validate')}
            >
              Valider
            </Button>
          )}
          {canReject && (
            <Button
              id={`${idPrefix}.reject`}
              variant="danger"
              disabled={submittingCode}
              onClick={() => openVerification('reject')}
            >
              Rejeter
            </Button>
          )}
        </div>
      </Card>

      <Modal
        open={pendingAction != null}
        onClose={closeVerification}
        title={pendingAction === 'reject' ? 'Rejeter le document' : 'Valider le document'}
        titleId={`${idPrefix}.verify.title`}
        size="md"
      >
        <div className="space-y-3">
          <p id={`${idPrefix}.verify.info`} className="text-sm text-gray-700">
            Un code de vérification vous sera envoyé par e-mail.
          </p>
          {pendingAction === 'reject' && (
            <Field label="Motif du rejet" id={`${idPrefix}.verify.comment.label`}>
              <Textarea
                id={`${idPrefix}.verify.comment`}
                rows={3}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
              />
            </Field>
          )}
          {!codeSent ? (
            <p id={`${idPrefix}.verify.hint`} className="text-sm text-gray-600">
              Cliquez sur Envoyer pour recevoir le code.
            </p>
          ) : (
            <>
              <Field label="Code de vérification" id={`${idPrefix}.verify.code.label`}>
                <Input
                  id={`${idPrefix}.verify.code`}
                  value={code}
                  maxLength={6}
                  autoFocus
                  onChange={(event) => setCode(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') {
                      event.preventDefault()
                      if (!submittingCode) void submitCode()
                    }
                  }}
                />
              </Field>
              <p id={`${idPrefix}.verify.countdown`} className="text-xs text-gray-500">
                {countdown > 0
                  ? `Nouveau code possible dans ${countdown} s.`
                  : 'Vous pouvez demander un nouveau code.'}
              </p>
            </>
          )}
          {verifyError && <ErrorBlock id={`${idPrefix}.verify.error`} message={verifyError} />}
          <div className="flex flex-wrap justify-end gap-2">
            {!codeSent && (
              <Button
                id={`${idPrefix}.verify.send`}
                variant="primary"
                disabled={sendingCode || (pendingAction === 'reject' && comment.trim() === '')}
                onClick={() => void sendCode()}
              >
                Envoyer
              </Button>
            )}
            {codeSent && (
              <>
                <Button
                  id={`${idPrefix}.verify.resend`}
                  variant="neutral"
                  disabled={sendingCode || countdown > 0}
                  onClick={() => void sendCode()}
                >
                  Renvoyer le code
                </Button>
                <Button
                  id={`${idPrefix}.verify.submit`}
                  variant="primary"
                  disabled={submittingCode || code.trim() === ''
                    || (pendingAction === 'reject' && comment.trim() === '')}
                  onClick={() => void submitCode()}
                >
                  Soumettre le code
                </Button>
              </>
            )}
            <Button
              id={`${idPrefix}.verify.cancel`}
              variant="neutral"
              onClick={closeVerification}
            >
              Annuler
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
