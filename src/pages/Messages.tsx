import { tr } from '../i18n/translate'
import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { messagesApi } from '../api/messages'
import { usersApi } from '../api/users'
import { ApiError } from '../api/client'
import { useAsync } from '../lib/useAsync'
import { Field, IconButton, Input, RefreshButton, Select } from '../components/ui'
import { RichTextArea } from '../components/RichTextArea'
import { EmptyState, ErrorBlock, LoadingBlock, Modal, PageHeader, Pagination, Table } from '../components/data'
import { dialog } from '../components/dialog'
import { formatDateTime } from '../lib/format'
import { hasHtmlTags, sanitizeHtml } from '../lib/sanitizeHtml'
import type { MessageDto } from '../api/types'

type Tab = 'inbox' | 'sent'

export function Messages() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'ADMIN'
  const [tab, setTab] = useState<Tab>('inbox')
  const [page, setPage] = useState(0)
  const size = user?.pageSize ?? 5

  const { data, loading, error, reload, setData } = useAsync(
    () => (tab === 'inbox' ? messagesApi.inbox(page, size) : messagesApi.sent(page, size)),
    [tab, page, size],
  )

  const { data: users } = useAsync(
    () => (isAdmin ? usersApi.findAll({ size: 100 }) : Promise.resolve(null)),
    [isAdmin],
  )

  const [composeOpen, setComposeOpen] = useState(false)
  const [recipientId, setRecipientId] = useState('')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)

  const [viewing, setViewing] = useState<MessageDto | null>(null)

  async function openMessage(message: MessageDto) {
    setViewing(message)
    if (tab === 'inbox' && !message.read) {
      try {
        await messagesApi.markRead(message.id)
        setData((prev) =>
          prev
            ? {
                ...prev,
                items: prev.items.map((m) => (m.id === message.id ? { ...m, read: true } : m)),
              }
            : prev,
        )
      } catch {
        // ignore
      }
    }
  }

  async function handleSend(e: FormEvent) {
    e.preventDefault()
    if (!recipientId || !subject.trim() || !body.trim()) {
      setFormError('Destinataire, objet et message sont obligatoires')
      return
    }
    setSubmitting(true)
    setFormError(null)
    try {
      await messagesApi.send(Number(recipientId), subject.trim(), sanitizeHtml(body))
      setComposeOpen(false)
      setRecipientId('')
      setSubject('')
      setBody('')
      if (tab === 'sent') reload()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete() {
    if (!viewing) return
    try {
      await messagesApi.delete(viewing.id)
      setViewing(null)
      reload()
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: 'inbox', label: tr('Messages.reception') },
    { key: 'sent', label: tr('Messages.envoyes') },
  ]

  return (
    <div>
      <PageHeader
        title={tr('Messages.messages')}
        titleId="Messages.messages"
        count={data?.total ?? 0}
        subtitle={tr('Messages.messagerie.interne')}
        subtitleId="Messages.messagerie.interne"
        actions={
          <>
            <RefreshButton onClick={reload} />
            {isAdmin ? (
              <IconButton
                icon="add"
                label={tr('Messages.nouveau.message')}
                variant="new"
                onClick={() => {
                  setComposeOpen(true)
                  setFormError(null)
                }} id="Messages.nouveau.message" />
            ) : null}
          </>
        }
      />

      {!isAdmin && (
        <div id="Messages.seuls.les.administrateurs.peuvent.rediger.des.messages.consu" className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-800">
          {tr('Messages.seuls.les.administrateurs.peuvent.rediger.des.messages.consu')}
        </div>
      )}

      <div className="mb-4 flex gap-1">
        {tabs.map((t) => (
          <button
            key={t.key}
            id={t.key === 'inbox' ? 'Messages.reception' : 'Messages.envoyes'}
            onClick={() => {
              setTab(t.key)
              setPage(0)
            }}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              tab === t.key ? 'bg-brand-600 text-white' : 'bg-white text-gray-700 hover:bg-gray-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <ErrorBlock message={error} />}
      {loading && <LoadingBlock />}

      {!loading && data && data.items.length > 0 && (
        <>
          <Table
            rowKey={(m) => m.id}
            onRowClick={openMessage}
            rows={data.items}
            startIndex={data.page * size}
            columns={[
              {
                key: 'subject',
                label: tr('Messages.objet.colonne'),
                render: (m) => (
                  <div>
                    <p id={`Messages.message.${m.id}.subject`} className={`font-medium ${m.read ? 'text-gray-700' : 'text-gray-900'}`}>
                      {m.subject}
                      {!m.read && (
                        <span id={`Messages.message.${m.id}.unreadDot`} className="ml-1.5 inline-block h-2 w-2 rounded-full bg-brand-600" />
                      )}
                    </p>
                    <p id={`Messages.message.${m.id}.bodyPreview`} className="max-w-md truncate text-xs text-gray-500">{m.body}</p>
                  </div>
                ),
              },
              {
                key: 'person',
                label: tab === 'inbox' ? tr('Messages.expediteur') : tr('Messages.destinataire.colonne'),
                render: (m) => {
                  const person = tab === 'inbox' ? m.sender : m.recipient
                  return person ? `${person.firstName} ${person.lastName}` : '—'
                },
              },
              {
                key: 'date',
                label: tr('Messages.date'),
                render: (m) => <span id={`Messages.message.${m.id}.date`} className="text-gray-500">{formatDateTime(m.createdAt)}</span>,
              },
            ]}
          />
          <Pagination page={data.page} totalPages={data.totalPages} total={data.total} onChange={setPage} />
        </>
      )}

      {!loading && data && data.items.length === 0 && (
        <EmptyState
          title={tr('Messages.aucun.message')}
          titleId="Messages.aucun.message"
          description={tab === 'inbox' ? tr('Messages.boite.reception.vide') : tr('Messages.aucun.envoi')}
          descriptionId="Messages.empty.description"
        />
      )}

      <Modal
        open={composeOpen}
        onClose={() => setComposeOpen(false)}
        title={tr('Messages.nouveau.message')}
        titleId="Messages.nouveau.message.modal"
        footer={
          <>
            <IconButton icon="cancel" label={tr('common.cancel')} onClick={() => setComposeOpen(false)} id="common.cancel" />
            <IconButton icon="send" label={tr('common.send')} variant="primary" className="w-auto" onClick={handleSend as never} disabled={submitting} loading={submitting} id="common.send" />
          </>
        }
      >
        <form onSubmit={handleSend} className="space-y-4">
          {formError && (
            <div id="Messages.formError" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {formError}
            </div>
          )}
          <Field label={tr('Messages.destinataire')} id="Messages.destinataire">
            <Select id="Messages.destinataire.select" value={recipientId} onChange={(e) => setRecipientId(e.target.value)}>
              <option id="Messages.selectionner" value="">{tr('Messages.selectionner')}</option>
              {(users?.items ?? [])
                .filter((u) => u.id !== user?.id)
                .map((u) => (
                  <option key={u.id} id={`Messages.destinataire.option.${u.id}`} value={u.id}>
                    {u.firstName} {u.lastName} ({u.username})
                  </option>
                ))}
            </Select>
          </Field>
          <Field label={tr('Messages.objet')} id="Messages.objet">
            <Input id="Messages.objet.input" value={subject} onChange={(e) => setSubject(e.target.value)} />
          </Field>
          <Field label={tr('Messages.message')} id="Messages.message">
            <RichTextArea id="Messages.message" value={body} onChange={setBody} />
          </Field>
        </form>
      </Modal>

      <Modal
        open={viewing !== null}
        onClose={() => setViewing(null)}
        title={viewing?.subject ?? 'Message'}
        titleId="Messages.view.title"
        footer={
          <>
            <IconButton icon="close" label={tr('common.close')} onClick={() => setViewing(null)} id="Messages.view.close" />
            <IconButton icon="delete" label={tr('common.delete')} variant="danger" onClick={handleDelete} id="common.delete" />
          </>
        }
      >
        {viewing && (
          <div className="space-y-3">
            <p id="Messages.view.meta" className="text-sm text-gray-500">
              {tab === 'inbox' ? tr('Messages.de') : tr('Messages.a')} :{' '}
              {(tab === 'inbox' ? viewing.sender : viewing.recipient)
                ? `${(tab === 'inbox' ? viewing.sender : viewing.recipient)!.firstName} ${
                    (tab === 'inbox' ? viewing.sender : viewing.recipient)!.lastName
                  }`
                : '—'}{' '}
              · {formatDateTime(viewing.createdAt)}
            </p>
            {hasHtmlTags(viewing.body) ? (
              <div
                id="Messages.view.body"
                className="space-y-1 text-sm text-gray-800 [&_h1]:text-xl [&_h1]:font-bold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:list-disc [&_ul]:pl-5"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(viewing.body) }}
              />
            ) : (
              <p id="Messages.view.body" className="whitespace-pre-wrap text-sm text-gray-800">{viewing.body}</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  )
}
