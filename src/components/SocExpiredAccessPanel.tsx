import { useEffect, useState } from 'react'
import { tr } from '../i18n/translate'
import {
  socExpiredAccessApi,
  type AccessHistoryDto,
  type ExpiredAccessDto,
} from '../api/license'
import { ApiError } from '../api/client'
import { Button, Field, Input } from './ui'
import { Badge } from './data'
import { dialog } from './dialog'

export function SocExpiredAccessPanel({ socId, onError }: { socId: number; onError?: (message: string) => void }) {
  const [data, setData] = useState<ExpiredAccessDto | null>(null)
  const [active, setActive] = useState(false)
  const [durationDays, setDurationDays] = useState(30)
  const [startDate, setStartDate] = useState('')
  const [history, setHistory] = useState<AccessHistoryDto[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [revoking, setRevoking] = useState(false)

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setHistory(null)
    socExpiredAccessApi.get(socId).then((dto) => {
      if (cancelled) return
      setData(dto)
      setActive(dto.active)
      setDurationDays(dto.durationDays)
      setStartDate(dto.startDate ?? '')
    }).catch((err) => {
      if (!cancelled) onError?.(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }).finally(() => {
      if (!cancelled) setLoading(false)
    })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socId])

  const applyResult = (dto: ExpiredAccessDto) => {
    setData(dto)
    setActive(dto.active)
    setDurationDays(dto.durationDays)
    setStartDate(dto.startDate ?? '')
  }

  const save = async () => {
    setSaving(true)
    try {
      const dto = await socExpiredAccessApi.update(socId, {
        active,
        durationDays,
      })
      applyResult(dto)
      await dialog.success(tr('License.access.saved'))
    } catch (err) {
      const message = err instanceof ApiError ? err.message : tr('common.unexpectedError')
      onError?.(message)
    } finally {
      setSaving(false)
    }
  }

  const revoke = async () => {
    const ok = await dialog.confirm(tr('License.access.revokeConfirm'))
    if (!ok) return
    setRevoking(true)
    try {
      const dto = await socExpiredAccessApi.revoke(socId)
      applyResult(dto)
      await dialog.success(tr('License.access.revoked'))
    } catch (err) {
      onError?.(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setRevoking(false)
    }
  }

  const loadHistory = async () => {
    try {
      const list = await socExpiredAccessApi.history(socId)
      setHistory(list)
    } catch (err) {
      onError?.(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  const endDate = startDate
    ? new Date(new Date(`${startDate}T00:00:00Z`).getTime() + durationDays * 86400000).toISOString().slice(0, 10)
    : (data?.endDate ?? '')

  const modeKind = data?.mode === 'READ_ONLY' ? 'warning' : data?.mode === 'BLOCKED' ? 'danger' : 'success'

  return (
    <div id="License.access.panel" className="sm:col-span-2 rounded-lg border border-gray-200 p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h3 id="License.access.title" className="text-sm font-semibold text-gray-900">
          {tr('License.access.title')}
        </h3>
        {data && (
          <Badge id="License.access.status" kind={modeKind}>
            {tr('License.access.status')} : {tr(`License.access.mode.${data.mode}`)}
          </Badge>
        )}
        {data?.licenseExpired && (
          <Badge id="License.access.licenseExpired" kind="muted">{tr('License.access.licenseExpired')}</Badge>
        )}
      </div>
      {loading ? (
        <p id="License.access.loading" className="text-sm text-gray-500">…</p>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label id="License.access.active" htmlFor="License.access.active.input" className="flex items-center gap-2 text-sm text-gray-700">
              <input
                id="License.access.active.input"
                type="checkbox"
                checked={active}
                onChange={(e) => setActive(e.target.checked)}
              />
              {tr('License.access.active')}
            </label>
          </div>
          <Field label={tr('License.access.duration')} id="License.access.duration">
            <Input
              id="License.access.duration.input"
              type="number"
              min={1}
              max={3650}
              value={durationDays}
              onChange={(e) => setDurationDays(Number(e.target.value) || 0)}
            />
          </Field>
          <Field label={tr('License.access.startDate')} id="License.access.startDate">
            <Input
              id="License.access.startDate.value"
              type="date"
              value={startDate}
              readOnly
            />
          </Field>
          <Field label={tr('License.access.endDate')} id="License.access.endDate">
            <Input
              id="License.access.endDate.value"
              type="date"
              value={endDate}
              disabled
            />
          </Field>
          <div className="sm:col-span-2 flex flex-wrap items-center gap-2">
            <Button
              id="License.access.save"
              type="button"
              disabled={saving || revoking}
              onClick={() => void save()}
            >
              {tr('License.access.save')}
            </Button>
            <Button
              id="License.access.revoke"
              type="button"
              variant="danger"
              disabled={saving || revoking}
              onClick={() => void revoke()}
            >
              {tr('License.access.revoke')}
            </Button>
            <Button id="License.access.history.button" type="button" variant="neutral" onClick={() => void loadHistory()}>
              {tr('License.access.history')}
            </Button>
          </div>
          {history && (
            <div id="License.access.history" className="sm:col-span-2 max-h-40 overflow-y-auto rounded-lg border border-gray-100 p-2">
              {history.length === 0 ? (
                <p id="License.access.history.empty" className="text-xs text-gray-500">{tr('License.access.history.empty')}</p>
              ) : (
                <ul className="space-y-1">
                  {history.map((h) => (
                    <li key={h.id} id={`License.access.history.${h.id}`} className="text-xs text-gray-700">
                      <span id={`License.access.history.${h.id}.date`}>{h.createdAt}</span>{' '}
                      <span id={`License.access.history.${h.id}.type`} className="font-semibold">{h.eventType}</span>{' '}
                      <span id={`License.access.history.${h.id}.message`}>{h.message}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
