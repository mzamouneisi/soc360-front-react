import { useEffect, useRef, useState } from 'react'
import { tr } from '../i18n/translate'
import { companyExportApi, type CompanyExportRequestDto } from '../api/license'
import { ApiError } from '../api/client'
import { Button, IconButton, Spinner } from './ui'

export function CompanyExportButton({ iconOnly = false }: { iconOnly?: boolean }) {
  const [request, setRequest] = useState<CompanyExportRequestDto | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const timer = useRef<number | null>(null)

  useEffect(() => () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
    }
  }, [])

  const clearTimer = () => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current)
      timer.current = null
    }
  }

  const downloadReady = async (req: CompanyExportRequestDto) => {
    await companyExportApi.download(req.id, req.fileName ?? 'export-societe.zip')
  }

  const poll = (id: number) => {
    clearTimer()
    timer.current = window.setTimeout(async () => {
      try {
        const next = await companyExportApi.get(id)
        setRequest(next)
        if (next.status === 'READY') {
          setBusy(false)
          await downloadReady(next)
        } else if (next.status === 'FAILED') {
          setBusy(false)
          setError(next.errorMessage ?? tr('License.export.failed', { message: '' }))
        } else {
          poll(id)
        }
      } catch (err) {
        setBusy(false)
        setError(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
      }
    }, 1500)
  }

  const launch = async (retry: boolean) => {
    setBusy(true)
    setError(null)
    clearTimer()
    try {
      const req = retry && request
        ? await companyExportApi.retry(request.id)
        : await companyExportApi.start()
      setRequest(req)
      if (req.status === 'READY') {
        setBusy(false)
        await downloadReady(req)
      } else if (req.status === 'FAILED') {
        setBusy(false)
        setError(req.errorMessage ?? tr('License.export.failed', { message: '' }))
      } else {
        poll(req.id)
      }
    } catch (err) {
      setBusy(false)
      setError(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  if (iconOnly) {
    return (
      <IconButton
        id="License.export.button"
        icon="download"
        label={tr('License.export.button')}
        variant="primary"
        data-readonly-allow="true"
        disabled={busy}
        loading={busy}
        onClick={() => void launch(request?.status === 'FAILED')}
      />
    )
  }

  return (
    <div className="inline-flex flex-wrap items-center justify-start gap-2">
      <Button
        id="License.export.button"
        type="button"
        variant="primary"
        className="!w-auto max-w-full whitespace-normal text-center"
        data-readonly-allow="true"
        disabled={busy}
        onClick={() => void launch(request?.status === 'FAILED')}
      >
        {busy ? <Spinner className="border-white border-t-transparent" /> : null}
        {busy ? tr('License.export.inProgress') : tr('License.export.button')}
      </Button>
      {busy && (
        <span id="License.export.inProgress" className="text-xs text-gray-600">
          {tr('License.export.inProgress')}
        </span>
      )}
      {request?.status === 'READY' && !busy && (
        <span id="License.export.ready" className="text-xs text-green-700">
          {tr('License.export.ready', { name: request.fileName ?? '' })}
        </span>
      )}
      {request?.status === 'FAILED' && !busy && (
        <span id="License.export.failed" className="text-xs text-red-700">
          {tr('License.export.failed', { message: request.errorMessage ?? '' })}
        </span>
      )}
      {error && (
        <span id="License.export.error" className="text-xs text-red-700">{error}</span>
      )}
      {request?.status === 'FAILED' && !busy && (
        <Button
          id="License.export.retry"
          type="button"
          className="!w-auto max-w-full whitespace-normal text-center"
          data-readonly-allow="true"
          onClick={() => void launch(true)}
        >
          {tr('License.export.retry')}
        </Button>
      )}
    </div>
  )
}
