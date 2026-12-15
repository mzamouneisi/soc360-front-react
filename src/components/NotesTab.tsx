import { useEffect, useState, type FormEvent } from 'react'
import { tr } from '../i18n/translate'
import { ApiError } from '../api/client'
import type { ProspectNoteDto, ProspectNoteRequest } from '../api/types'
import { Pagination } from './data'
import { dialog } from './dialog'
import { Field, IconButton, Input, Textarea } from './ui'
import { filterRows } from '../lib/tableSearch'

function today(): string {
  return new Date().toISOString().slice(0, 10)
}

function formatDate(value: string | null): string {
  if (!value) return '—'
  const [year, month, day] = value.split('-')
  return year && month && day ? `${day}/${month}/${year}` : value
}

function noteClassName(note: ProspectNoteDto): string {
  const base = 'rounded-lg border px-3 py-2'
  if (note.color === 'green') return `${base} border-green-200 bg-green-50`
  if (note.color === 'blue') return `${base} border-blue-200 bg-blue-50`
  return `${base} border-gray-100 bg-gray-50`
}

function noteText(note: ProspectNoteDto): string {
  const key = note.eventType === 'CONVERSION_CLIENT'
    ? 'Prospects.note.converted.client'
    : note.eventType === 'CONVERSION_SUPPLIER'
      ? 'Prospects.note.converted.supplier'
      : null
  if (!key) return note.content
  const translated = tr(key)
  return translated === key ? note.content : translated
}

interface NotesTabProps<T> {
  prefix: string
  entity: T | null
  notes: ProspectNoteDto[]
  pageSize: number
  addNote: (id: number, request: ProspectNoteRequest) => Promise<T>
  deleteNote: (id: number, noteId: number) => Promise<T>
  onUpdated: (updated: T) => void
}

function entityId<T>(entity: T | null): number | null {
  if (!entity || typeof entity !== 'object') return null
  const id = (entity as { id?: unknown }).id
  return typeof id === 'number' ? id : null
}

export function NotesTab<T>({
  prefix,
  entity,
  notes,
  pageSize,
  addNote,
  deleteNote,
  onUpdated,
}: NotesTabProps<T>) {
  const [noteDate, setNoteDate] = useState(today())
  const [noteContent, setNoteContent] = useState('')
  const [noteError, setNoteError] = useState<string | null>(null)
  const [noteSubmitting, setNoteSubmitting] = useState(false)
  const [notePage, setNotePage] = useState(0)
  const [search, setSearch] = useState('')
  const id = entityId(entity)

  useEffect(() => {
    setNotePage(0)
    setSearch('')
  }, [id])

  const filteredNotes = filterRows(notes, search, (note) => [
    note.content,
    note.author ?? '',
    note.noteDate ?? '',
    formatDate(note.noteDate),
  ].join(' '))
  const totalPages = Math.max(1, Math.ceil(filteredNotes.length / Math.max(1, pageSize)))
  const safePage = Math.min(notePage, totalPages - 1)
  const visibleNotes = filteredNotes.slice(safePage * pageSize, safePage * pageSize + pageSize)

  async function handleAddNote(event: FormEvent) {
    event.preventDefault()
    if (id == null) return
    if (!noteContent.trim()) {
      setNoteError(tr(`${prefix}.note.obligatoire`))
      return
    }
    setNoteSubmitting(true)
    setNoteError(null)
    try {
      const updated = await addNote(id, {
        noteDate: noteDate || null,
        content: noteContent.trim(),
      })
      onUpdated(updated)
      setNoteContent('')
      setNoteDate(today())
      setSearch('')
      setNotePage(0)
    } catch (err) {
      setNoteError(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setNoteSubmitting(false)
    }
  }

  async function handleDeleteNote(noteId: number) {
    if (id == null) return
    if (!(await dialog.confirm(tr(`${prefix}.deleteNoteConfirm`), { variant: 'warning', danger: true }))) {
      return
    }
    try {
      onUpdated(await deleteNote(id, noteId))
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  if (id == null) {
    return (
      <p id={`${prefix}.notes.saveFirst`} className="text-sm text-gray-500">
        {tr(`${prefix}.notes.saveFirst`)}
      </p>
    )
  }

  return (
    <div id={`${prefix}.notes.panel`}>
      <h3 id={`${prefix}.notes.title`} className="mb-3 text-base font-semibold text-gray-900">
        {tr(`${prefix}.notes.title`)}
      </h3>
      <form id={`${prefix}.notes.form`} onSubmit={handleAddNote} className="mb-4 space-y-3 rounded-lg border border-gray-200 p-3">
        {noteError && <div id={`${prefix}.notes.error`} className="text-sm text-red-600">{noteError}</div>}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label={tr(`${prefix}.noteDate`)} id={`${prefix}.noteDate`}>
            <Input
              id={`${prefix}.noteDate.input`}
              type="date"
              value={noteDate}
              onChange={(event) => setNoteDate(event.target.value)}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label={tr(`${prefix}.noteContent`)} id={`${prefix}.noteContent`}>
              <Textarea
                id={`${prefix}.noteContent.input`}
                rows={3}
                value={noteContent}
                onChange={(event) => setNoteContent(event.target.value)}
              />
            </Field>
          </div>
        </div>
        <div className="flex justify-end">
          <IconButton
            icon="add"
            label={tr(`${prefix}.addNote`)}
            variant="primary"
            type="submit"
            disabled={noteSubmitting}
            loading={noteSubmitting}
            id={`${prefix}.notes.add`}
          />
        </div>
      </form>

      <div className="mb-3">
        <Field label={tr(`${prefix}.notes.search`)} id={`${prefix}.notes.search`}>
          <Input
            id={`${prefix}.notes.search.input`}
            type="search"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value)
              setNotePage(0)
            }}
            placeholder={tr(`${prefix}.notes.search`)}
          />
        </Field>
      </div>

      {filteredNotes.length === 0 ? (
        <p id={`${prefix}.notes.empty`} className="text-gray-500">
          {notes.length === 0 ? tr(`${prefix}.noNotes`) : tr('common.noResults')}
        </p>
      ) : (
        <div className="space-y-2">
          {visibleNotes.map((note) => (
            <div id={`${prefix}.notes.${note.id}`} key={note.id} className={noteClassName(note)}>
              <div className="flex items-center justify-between gap-2">
                <span id={`${prefix}.notes.${note.id}.date`} className="text-xs font-semibold text-gray-600">{formatDate(note.noteDate)}</span>
                <IconButton
                  icon="delete"
                  label={tr('common.delete')}
                  variant="danger"
                  onClick={() => void handleDeleteNote(note.id)}
                  id={`${prefix}.notes.${note.id}.delete`}
                />
              </div>
              <p id={`${prefix}.notes.${note.id}.content`} className="whitespace-pre-wrap text-sm text-gray-800">{noteText(note)}</p>
              {note.author ? (
                <p id={`${prefix}.notes.${note.id}.author`} className="mt-1 text-xs text-gray-400">{note.author}</p>
              ) : null}
            </div>
          ))}
        </div>
      )}
      <Pagination
        page={safePage}
        totalPages={totalPages}
        total={filteredNotes.length}
        onChange={setNotePage}
        idPrefix={`${prefix}.notes`}
      />
    </div>
  )
}
