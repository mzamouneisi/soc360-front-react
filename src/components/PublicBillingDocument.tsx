import { useState } from 'react'
import type { FormEvent } from 'react'
import { useParams } from 'react-router-dom'
import { ApiError } from '../api/client'
import { publicBillingApi } from '../api/billing'
import { BILLING_STATUS_LABELS } from '../lib/billingStatus'
import { formatMoney } from '../lib/format'
import { Badge, ErrorBlock, PageHeader } from './data'
import { Button, Card } from './ui'
import { dialog } from './dialog'
import type { PublicBillingDto } from '../api/types'

/**
 * Page publique d'un devis/facture : le client saisit le code d'accès reçu par email, consulte
 * le récapitulatif puis valide ou rejette le document (commentaire obligatoire au rejet).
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
  const label = kind === 'QUOTE' ? 'devis' : 'facture'
  const [code, setCode] = useState('')
  const [data, setData] = useState<PublicBillingDto | null>(null)
  const [loading, setLoading] = useState(false)
  const [acting, setActing] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function submitCode(event: FormEvent) {
    event.preventDefault()
    if (!token) {
      setError('Document introuvable.')
      return
    }
    setLoading(true)
    setError(null)
    try {
      setData(await publicBillingApi.access(token, code.trim()))
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Impossible d'accéder au document.")
    } finally {
      setLoading(false)
    }
  }

  async function openPdf() {
    try {
      const url = await publicBillingApi.pdfUrl(token, code.trim())
      window.open(url, '_blank', 'noopener')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'PDF indisponible.')
    }
  }

  async function act(kindOfAction: 'validate' | 'pay') {
    setActing(true)
    setError(null)
    try {
      const updated = kindOfAction === 'validate'
        ? await publicBillingApi.validate(token, code.trim())
        : await publicBillingApi.pay(token, code.trim())
      setData(updated)
      dialog.success(kindOfAction === 'validate' ? 'Document validé.' : 'Paiement enregistré.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Opération impossible.')
    } finally {
      setActing(false)
    }
  }

  async function reject() {
    const comment = await dialog.prompt(
      kind === 'QUOTE' ? 'Motif du rejet du devis (obligatoire) :' : 'Motif du rejet de la facture (obligatoire) :',
      '',
      {
        title: kind === 'QUOTE' ? 'Rejeter le devis' : 'Rejeter la facture',
        variant: 'warning',
        okLabel: 'Rejeter',
        danger: true,
        multiline: true,
      },
    )
    if (comment === null) return
    if (comment.trim() === '') {
      setError('Un commentaire est obligatoire pour rejeter ce document.')
      return
    }
    setActing(true)
    setError(null)
    try {
      setData(await publicBillingApi.reject(token, code.trim(), comment.trim()))
      dialog.success('Document rejeté.')
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Opération impossible.')
    } finally {
      setActing(false)
    }
  }

  if (!data) {
    return (
      <div className="mx-auto max-w-xl p-6">
        <PageHeader title={accessTitle} titleId={`${idPrefix}.title`} />
        <Card id={`${idPrefix}.accessCard`} className="p-6">
          <p id={`${idPrefix}.intro`} className="text-sm text-gray-600">
            Saisissez le code d'accès reçu par email pour consulter votre {label}.
          </p>
          <form
            id={`${idPrefix}.accessForm`}
            className="mt-4 flex flex-col gap-3 sm:flex-row"
            onSubmit={(event) => void submitCode(event)}
          >
            <input
              id={`${idPrefix}.code`}
              className="w-full rounded-xl border border-gray-300 px-3 py-2 font-mono text-sm uppercase tracking-widest focus:border-brand-500 focus:outline-none"
              value={code}
              autoFocus
              maxLength={12}
              autoComplete="one-time-code"
              placeholder="Code d'accès"
              onChange={(event) => setCode(event.target.value.toUpperCase())}
            />
            <Button id={`${idPrefix}.access`} type="submit" disabled={loading || code.trim() === ''}>
              Accéder
            </Button>
          </form>
          {error && <ErrorBlock id={`${idPrefix}.accessError`} message={error} />}
        </Card>
      </div>
    )
  }

  const closed = data.status === 'PAID' || data.status === 'CANCELLED'
  const canValidate = !closed && data.status !== 'VALIDATED'
  const canReject = !closed && data.status !== 'REJECTED' && data.status !== 'VALIDATED'
  const canPay = kind === 'INVOICE' && data.status === 'VALIDATED'

  return (
    <div className="mx-auto max-w-3xl p-6">
      <PageHeader
        title={`${kind === 'QUOTE' ? 'Devis' : 'Facture'} ${data.number}`}
        titleId={`${idPrefix}.documentTitle`}
        subtitle={data.clientName ?? undefined}
      />
      <Card id={`${idPrefix}.card`} className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span id={`${idPrefix}.number`} className="text-sm text-gray-600">
            {data.number}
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
                <td id={`${idPrefix}.line.${index}.unitPrice`} className="py-2 text-right">{formatMoney(line.unitPrice)}</td>
                <td id={`${idPrefix}.line.${index}.amount`} className="py-2 text-right">{formatMoney(line.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex flex-col items-end gap-1 text-sm text-gray-700">
          {data.discount > 0 && (
            <span id={`${idPrefix}.discount`}>
              Remise : {data.discountType === 'AMOUNT' ? formatMoney(data.discount) : `${data.discount} %`}
            </span>
          )}
          <span id={`${idPrefix}.totalHt`}>Total HT : {formatMoney(data.totalHt)}</span>
          <span id={`${idPrefix}.vatRate`}>TVA : {data.vatRate} %</span>
          <span id={`${idPrefix}.totalTtc`} className="text-lg font-semibold text-gray-900">
            Total TTC : {formatMoney(data.totalTtc)}
          </span>
        </div>

        {data.status === 'VALIDATED' && (
          <p id={`${idPrefix}.validatedNotice`} className="mt-4 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
            {kind === 'QUOTE'
              ? 'Devis validé : votre conseiller peut maintenant générer la facture.'
              : 'Facture validée : vous pouvez maintenant la régler.'}
          </p>
        )}
        {data.status === 'REJECTED' && (
          <div id={`${idPrefix}.rejectedNotice`} className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <p>{kind === 'QUOTE' ? 'Devis rejeté.' : 'Facture rejetée.'}</p>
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
            disabled={acting}
            onClick={() => void openPdf()}
          >
            Télécharger le PDF
          </Button>
          {canValidate && (
            <Button
              id={`${idPrefix}.validate`}
              variant="green"
              disabled={acting}
              onClick={() => void act('validate')}
            >
              Valider
            </Button>
          )}
          {canReject && (
            <Button
              id={`${idPrefix}.reject`}
              variant="danger"
              disabled={acting}
              onClick={() => void reject()}
            >
              Rejeter
            </Button>
          )}
          {canPay && (
            <Button
              id={`${idPrefix}.pay`}
              variant="primary"
              disabled={acting}
              onClick={() => void act('pay')}
            >
              Payer la facture
            </Button>
          )}
        </div>
      </Card>
    </div>
  )
}
