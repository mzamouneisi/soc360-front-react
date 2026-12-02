import { tr } from '../i18n/translate'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { prospectsApi } from '../api/prospects'
import { socsApi } from '../api/socs'
import { ApiError } from '../api/client'
import { useAsync } from '../lib/useAsync'
import { findCountrySuggestions, isKnownCountry } from '../lib/countries'
import { isValidPhone } from '../lib/validation'
import { FlagField } from '../components/FlagField'
import {
  findCityByPostalCode,
  findPostalCodeByCity,
  findStreetSuggestions,
  frenchCityMatchesPostalCode,
  frenchStreetExists,
  isFranceCountry,
} from '../lib/frenchAddress'
import { Field, IconButton, Input, RefreshButton, Select, Textarea, Card } from '../components/ui'
import { Badge, EmptyState, ErrorBlock, LoadingBlock, Modal, PageHeader, Pagination, Table } from '../components/data'
import { dialog } from '../components/dialog'
import { useSoc } from '../soc/SocContext'
import { AddSocModal } from '../soc/AddSocModal'
import type { ProspectDto, ProspectKind, ProspectNoteDto, ProspectTarget, SocDto } from '../api/types'

interface FormState {
  name: string
  kind: ProspectKind
  contactName: string
  contactEmail: string
  contactPhone: string
  address: string
  street: string
  postalCode: string
  city: string
  country: string
  notesText: string
}

const emptyForm: FormState = {
  name: '',
  kind: 'PERSON',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
  address: '',
  street: '',
  postalCode: '',
  city: '',
  country: 'FRANCE',
  notesText: '',
}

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

export function Prospects() {
  const { user } = useAuth()
  const { selectedSocId, selectedSoc } = useSoc()
  const socId = selectedSocId ?? user?.socId ?? undefined
  const isAdmin = user?.role === 'ADMIN'
  const listSocId = isAdmin ? undefined : socId

  const { data, loading, error, reload, setData } = useAsync(
    () => prospectsApi.findAll(listSocId),
    [listSocId],
  )

  const [editing, setEditing] = useState<ProspectDto | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [modalOpen, setModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [streetSuggestions, setStreetSuggestions] = useState<string[]>([])
  const streetTimer = useRef<number | null>(null)
  const [company, setCompany] = useState<SocDto | null>(null)
  const [addSocOpen, setAddSocOpen] = useState(false)
  const [cityValid, setCityValid] = useState(false)
  const [streetValid, setStreetValid] = useState(false)
  const addressVerification = useRef(0)
  const cityVerification = useRef(0)
  const countrySuggestions = findCountrySuggestions(form.country)
  const countryValue = form.country.trim()
  const postalValue = form.postalCode.trim()
  const cityValue = form.city.trim()
  const streetValue = form.street.trim()
  const countryValid: boolean | null = countryValue ? isKnownCountry(form.country) : null
  const postalCodeValid: boolean | null = postalValue
    ? (isFranceCountry(form.country)
      ? /^\d{5}$/.test(postalValue)
      : /^[A-Za-z0-9 \-]{2,20}$/.test(postalValue))
    : null
  const emailValue = form.contactEmail.trim()
  const emailValid: boolean | null = emailValue
    ? /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailValue)
    : null
  const phoneValue = form.contactPhone.trim()
  const phoneValid: boolean | null = phoneValue ? isValidPhone(phoneValue) : null
  const cityFlag: boolean | null = cityValue ? cityValid : null
  const streetFlag: boolean | null = streetValue ? streetValid : null
  const addressFilled = Boolean(countryValue || postalValue || cityValue || streetValue)
  const addressHasInvalid = countryValid === false || postalCodeValid === false
    || cityFlag === false || streetFlag === false
  // Aucun X pour des champs simplement vides : X seulement si une valeur saisie est invalide,
  // ✓ seulement si toute l'adresse est renseignée et valide.
  const addressGreen: boolean | null = addressHasInvalid
    ? false
    : addressFilled && countryValid === true && postalCodeValid === true
      && cityFlag === true && streetFlag === true
      ? true
      : null

  function resetAddressFlags() {
    addressVerification.current += 1
    cityVerification.current += 1
    setCityValid(false)
    setStreetValid(false)
  }

  /** Vérifie que la ville correspond bien au code postal (France). */
  async function verifyCity(cityValue?: string, postalValue?: string, countryValue?: string) {
    const city = (cityValue ?? form.city).trim()
    const postalCode = (postalValue ?? form.postalCode).trim()
    const country = countryValue ?? form.country
    if (!city) {
      setCityValid(false)
      return
    }
    if (!isFranceCountry(country)) {
      setCityValid(true)
      return
    }
    if (!/^\d{5}$/.test(postalCode)) {
      setCityValid(false)
      return
    }
    const requestId = ++cityVerification.current
    const matches = await frenchCityMatchesPostalCode(city, postalCode)
    if (cityVerification.current === requestId) {
      setCityValid(matches)
    }
  }

  /** Vérifie l'existence de la rue à la fin de la saisie. */
  async function verifyStreet(streetValue?: string, postalValue?: string, countryValue?: string) {
    const street = (streetValue ?? form.street).trim()
    const postalCode = (postalValue ?? form.postalCode).trim()
    const country = countryValue ?? form.country
    if (!street) {
      setStreetValid(false)
      return
    }
    if (!isFranceCountry(country)) {
      setStreetValid(true)
      return
    }
    if (!/^\d{5}$/.test(postalCode)) {
      setStreetValid(false)
      return
    }
    const requestId = ++addressVerification.current
    const streetOk = await frenchStreetExists(street, postalCode)
    if (addressVerification.current === requestId) {
      setStreetValid(streetOk)
    }
  }

  useEffect(() => () => {
    if (streetTimer.current) window.clearTimeout(streetTimer.current)
  }, [])

  const [convertMenuId, setConvertMenuId] = useState<number | null>(null)
  const [noteProspect, setNoteProspect] = useState<ProspectDto | null>(null)
  const [noteOpen, setNoteOpen] = useState(false)
  const [noteDate, setNoteDate] = useState(today())
  const [noteContent, setNoteContent] = useState('')
  const [noteError, setNoteError] = useState<string | null>(null)
  const [noteSubmitting, setNoteSubmitting] = useState(false)
  const [notePage, setNotePage] = useState(0)

  function openCreate() {
    const defaultCountry = (selectedSoc?.country ?? emptyForm.country).toUpperCase()
    setForm({ ...emptyForm, country: defaultCountry })
    setEditing(null)
    setFormError(null)
    setCompany(null)
    setAddSocOpen(false)
    setModalOpen(true)
  }

  function openEdit(prospect: ProspectDto) {
    const country = (prospect.country ?? '').toUpperCase()
    const city = prospect.city ?? ''
    const postalCode = prospect.postalCode ?? ''
    const street = prospect.street ?? ''
    setForm({
      name: prospect.name,
      kind: prospect.kind,
      contactName: prospect.contactName ?? '',
      contactEmail: prospect.contactEmail ?? '',
      contactPhone: prospect.contactPhone ?? '',
      address: prospect.address ?? '',
      street,
      postalCode,
      city,
      country,
      notesText: prospect.notesText ?? '',
    })
    setEditing(prospect)
    setCompany(null)
    setAddSocOpen(false)
    setFormError(null)
    setModalOpen(true)
    if (prospect.kind === 'COMPANY' && prospect.companyId != null) {
      void socsApi.getById(prospect.companyId)
        .then((details) => setCompany(details.soc))
        .catch(() => setCompany(null))
    }
    // Vérifie les flags ville/rue dès l'ouverture (adresse déjà enregistrée).
    void verifyCity(city, postalCode, country)
    void verifyStreet(street, postalCode, country)
  }

  async function handlePostalCodeChange(value: string) {
    resetAddressFlags()
    setStreetSuggestions([])
    setForm((previous) => ({ ...previous, postalCode: value }))
    if (isFranceCountry(form.country) && /^\d{5}$/.test(value)) {
      const city = await findCityByPostalCode(value)
      if (city) {
        setForm((previous) => ({ ...previous, city }))
        // Ville déduite du code postal par la BAN : elle est donc valide.
        setCityValid(true)
      }
    }
  }

  async function handleCityBlur() {
    const city = form.city.trim()
    if (!city) {
      setCityValid(false)
      return
    }
    if (!isFranceCountry(form.country)) {
      setCityValid(true)
      return
    }
    let postalCode = form.postalCode.trim()
    if (!postalCode) {
      const found = await findPostalCodeByCity(city)
      if (found) {
        postalCode = found
        resetAddressFlags()
        setForm((previous) => ({ ...previous, postalCode: found }))
        setCityValid(true)
        return
      }
    }
    await verifyCity(city, postalCode)
  }

  function handleCityChange(value: string) {
    cityVerification.current += 1
    setCityValid(false)
    setForm((previous) => ({ ...previous, city: value }))
  }

  function handleCountryChange(value: string) {
    const country = value.toUpperCase()
    resetAddressFlags()
    setForm((previous) => ({ ...previous, country }))
    if (!isFranceCountry(country)) {
      setStreetSuggestions([])
    }
  }

  function handleStreetChange(value: string) {
    addressVerification.current += 1
    setStreetValid(false)
    setForm((previous) => ({ ...previous, street: value }))
    if (streetTimer.current) {
      window.clearTimeout(streetTimer.current)
    }
    const postalCode = form.postalCode.trim()
    if (!isFranceCountry(form.country) || !/^\d{5}$/.test(postalCode) || value.trim().length < 3) {
      setStreetSuggestions([])
      return
    }
    streetTimer.current = window.setTimeout(() => {
      void findStreetSuggestions(value, postalCode, form.city).then(setStreetSuggestions)
    }, 300)
  }

  async function handleCompanyCreated(soc: { id: number; name: string }) {
    setAddSocOpen(false)
    try {
      const details = await socsApi.getById(soc.id)
      const created = details.soc
      setCompany(created)
      setForm((previous) => ({
        ...previous,
        name: created.name,
        street: created.address?.street ?? previous.street,
        postalCode: created.address?.zipCode ?? previous.postalCode,
        city: created.address?.city ?? previous.city,
        country: created.address?.country?.toUpperCase() ?? previous.country,
        address: [
          created.address?.street,
          [created.address?.zipCode, created.address?.city].filter(Boolean).join(' '),
          created.address?.country,
        ].filter(Boolean).join(', '),
      }))
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!form.name.trim()) {
      setFormError(tr('Prospects.nom.obligatoire'))
      return
    }
    const email = form.contactEmail.trim()
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      setFormError(tr('Prospects.email.invalid'))
      return
    }
    const phone = form.contactPhone.trim()
    if (phone && !isValidPhone(phone)) {
      setFormError(tr('Prospects.phone.invalid'))
      return
    }
    if (form.kind !== 'COMPANY' && addressGreen === false) {
      const confirmed = await dialog.confirm(
        "L'adresse n'est pas valide. Voulez-vous confirmer la sauvegarde ?",
        { variant: 'warning', danger: true, okLabel: 'Enregistrer' },
      )
      if (!confirmed) return
    }
    setSubmitting(true)
    setFormError(null)
    try {
      const payload = {
        name: form.name.trim(),
        kind: form.kind,
        contactName: form.contactName.trim() || null,
        contactEmail: form.contactEmail.trim() || null,
        contactPhone: form.contactPhone.trim() || null,
        address: form.address.trim() || null,
        street: form.street.trim() || null,
        postalCode: form.postalCode.trim() || null,
        city: form.city.trim() || null,
        country: form.country.trim() || null,
        notesText: form.notesText.trim() || null,
        companyId: form.kind === 'COMPANY' ? company?.id ?? null : null,
        socId: socId ?? null,
        socParentId: socId ?? null,
        status: editing?.status ?? 'ACTIVE',
      }
      if (editing) {
        await prospectsApi.update(editing.id, payload)
      } else {
        await prospectsApi.create(payload)
      }
      setModalOpen(false)
      reload()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleDelete(prospect: ProspectDto) {
    if (!(await dialog.confirm(tr('Prospects.deleteConfirm'), { variant: 'warning', danger: true, okLabel: tr('common.delete') }))) {
      return
    }
    try {
      await prospectsApi.delete(prospect.id)
      setData((data ?? []).filter((item) => item.id !== prospect.id))
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  useEffect(() => {
    if (convertMenuId == null) return
    const close = () => setConvertMenuId(null)
    window.addEventListener('click', close)
    return () => window.removeEventListener('click', close)
  }, [convertMenuId])

  async function handleConvert(prospect: ProspectDto, target: ProspectTarget) {
    const targetLabel = target === 'CLIENT' ? tr('Prospects.target.client') : tr('Prospects.target.supplier')
    if (!(await dialog.confirm(tr('Prospects.convertConfirm', { target: targetLabel }), { variant: 'question' }))) {
      return
    }
    try {
      const updated = await prospectsApi.convert(prospect.id, target)
      setData((data ?? []).map((item) => (item.id === updated.id ? updated : item)))
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  function openNotes(prospect: ProspectDto) {
    setNoteProspect(prospect)
    setNoteDate(today())
    setNoteContent('')
    setNoteError(null)
    setNotePage(0)
    setNoteOpen(true)
  }

  function refreshProspect(updated: ProspectDto) {
    setNoteProspect(updated)
    setData((data ?? []).map((item) => (item.id === updated.id ? updated : item)))
  }

  async function handleAddNote(event: FormEvent) {
    event.preventDefault()
    if (!noteProspect) return
    if (!noteContent.trim()) {
      setNoteError(tr('Prospects.note.obligatoire'))
      return
    }
    setNoteSubmitting(true)
    setNoteError(null)
    try {
      const updated = await prospectsApi.addNote(noteProspect.id, {
        noteDate: noteDate || null,
        content: noteContent.trim(),
      })
      refreshProspect(updated)
      setNoteContent('')
      setNoteDate(today())
      setNotePage(0)
    } catch (err) {
      setNoteError(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setNoteSubmitting(false)
    }
  }

  async function handleDeleteNote(noteId: number) {
    if (!noteProspect) return
    if (!(await dialog.confirm(tr('Prospects.deleteNoteConfirm'), { variant: 'warning', danger: true }))) {
      return
    }
    try {
      refreshProspect(await prospectsApi.deleteNote(noteProspect.id, noteId))
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  const notePageSize = user?.pageSize ?? 5
  const notes = noteProspect?.notes ?? []
  const noteTotalPages = Math.max(1, Math.ceil(notes.length / notePageSize))
  const safeNotePage = Math.min(notePage, noteTotalPages - 1)
  const visibleNotes = notes.slice(safeNotePage * notePageSize, safeNotePage * notePageSize + notePageSize)

  return (
    <div>
      <PageHeader
        title={tr('Prospects.title')}
        titleId="Prospects.title"
        count={(data ?? []).length}
        subtitle={tr('Prospects.subtitle')}
        subtitleId="Prospects.subtitle"
        actions={
          <>
            <RefreshButton onClick={reload} />
            <IconButton
              icon="add"
              label={tr('Prospects.new')}
              variant="new"
              onClick={openCreate}
              id="Prospects.new"
            />
          </>
        }
      />

      {error && <ErrorBlock id="Prospects.error" message={error} />}
      {loading && <LoadingBlock />}
      {!loading && data && data.length > 0 && (
        <Table
          paginate
          rowKey={(prospect) => prospect.id}
          rows={data}
          onRowClick={openEdit}
          columns={[
            {
              key: 'Prospects.name',
              label: tr('Prospects.name'),
              render: (prospect) => (
                <div>
                  <p id={`Prospects.row.${prospect.id}.name`} className="font-medium text-gray-900">{prospect.name}</p>
                  <p id={`Prospects.row.${prospect.id}.kind`} className="text-xs text-gray-500">
                    {prospect.kind === 'PERSON' ? tr('Prospects.kind.person') : tr('Prospects.kind.company')}
                  </p>
                </div>
              ),
            },
            ...(isAdmin
              ? [{
                  key: 'Prospects.societe',
                  label: tr('Prospects.societe'),
                  render: (prospect: ProspectDto) => (
                    <span id={`Prospects.row.${prospect.id}.soc`}>
                      {prospect.socParent?.name ?? prospect.soc?.name ?? '—'}
                    </span>
                  ),
                }]
              : []),
            {
              key: 'Prospects.contactName',
              label: tr('Prospects.contactName'),
              render: (prospect) => (
                <div>
                  {prospect.contactName ? <p id={`Prospects.row.${prospect.id}.contactName`} className="text-gray-900">{prospect.contactName}</p> : null}
                  {prospect.contactEmail ? <p id={`Prospects.row.${prospect.id}.email`} className="text-xs text-gray-500">{prospect.contactEmail}</p> : null}
                  {prospect.contactPhone ? <p id={`Prospects.row.${prospect.id}.phone`} className="text-xs text-gray-500">{prospect.contactPhone}</p> : null}
                  {!prospect.contactName && !prospect.contactEmail && !prospect.contactPhone ? (
                    <span id={`Prospects.row.${prospect.id}.contactEmpty`} className="text-gray-400">—</span>
                  ) : null}
                </div>
              ),
            },
            {
              key: 'Prospects.lastNote',
              label: tr('Prospects.lastNote'),
              render: (prospect) => (
                <span id={`Prospects.row.${prospect.id}.lastNote`}>{formatDate(prospect.lastNoteDate)}</span>
              ),
            },
            {
              key: 'Prospects.status',
              label: tr('Prospects.status'),
              render: (prospect) => (
                <div className="flex flex-col gap-1">
                  <Badge kind={prospect.status === 'ACTIVE' ? 'success' : 'muted'} id={`Prospects.row.${prospect.id}.status`}>
                    {prospect.status === 'ACTIVE' ? tr('Prospects.active') : tr('Prospects.archived')}
                  </Badge>
                  {prospect.convertedTo ? (
                    <span id={`Prospects.row.${prospect.id}.converted`} className="text-xs text-gray-500">
                      {tr('Prospects.convertedTo')} {prospect.convertedTo === 'CLIENT' ? tr('Prospects.target.client') : tr('Prospects.target.supplier')}
                    </span>
                  ) : null}
                </div>
              ),
            },
            {
              key: 'actions',
              label: '',
              render: (prospect) => (
                <div id={`Prospects.row.${prospect.id}.actions`} className="flex justify-end gap-1">
                  <IconButton
                    icon="history"
                    label={tr('Prospects.notes')}
                    variant="history"
                    onClick={(event) => { event.stopPropagation(); openNotes(prospect) }}
                    id={`Prospects.row.${prospect.id}.notes`}
                  />
                  {prospect.status === 'ACTIVE' ? (
                    <>
                      <div className="relative">
                        <IconButton
                          icon="convert"
                          label={tr('Prospects.convert')}
                          variant="ok"
                          onClick={(event) => {
                            event.stopPropagation()
                            setConvertMenuId(convertMenuId === prospect.id ? null : prospect.id)
                          }}
                          id={`Prospects.row.${prospect.id}.convert`}
                        />
                        {convertMenuId === prospect.id && (
                          <Card
                            id={`Prospects.row.${prospect.id}.convertMenu`}
                            className="absolute right-0 top-full z-20 mt-1 w-56 p-3 text-left shadow-lg"
                            onClick={(event) => event.stopPropagation()}
                          >
                            <p id={`Prospects.row.${prospect.id}.convertMenu.title`} className="mb-2 text-sm font-semibold text-gray-900">
                              {tr('Prospects.convertTo')}
                            </p>
                            <label
                              id={`Prospects.row.${prospect.id}.convert.client.label`}
                              className="flex items-center gap-2 py-1 text-sm text-gray-700"
                            >
                              <input
                                id={`Prospects.row.${prospect.id}.convert.client`}
                                type="radio"
                                name={`Prospects.convert.${prospect.id}`}
                                onChange={() => {
                                  setConvertMenuId(null)
                                  void handleConvert(prospect, 'CLIENT')
                                }}
                              />
                              <span className="capitalize">{tr('Prospects.target.client')}</span>
                            </label>
                            <label
                              id={`Prospects.row.${prospect.id}.convert.supplier.label`}
                              className="flex items-center gap-2 py-1 text-sm text-gray-700"
                            >
                              <input
                                id={`Prospects.row.${prospect.id}.convert.supplier`}
                                type="radio"
                                name={`Prospects.convert.${prospect.id}`}
                                onChange={() => {
                                  setConvertMenuId(null)
                                  void handleConvert(prospect, 'SUPPLIER')
                                }}
                              />
                              <span className="capitalize">{tr('Prospects.target.supplier')}</span>
                            </label>
                          </Card>
                        )}
                      </div>
                    </>
                  ) : null}
                  <IconButton
                    icon="edit"
                    label={tr('common.edit')}
                    variant="primary"
                    onClick={(event) => { event.stopPropagation(); openEdit(prospect) }}
                    id={`Prospects.row.${prospect.id}.edit`}
                  />
                  <IconButton
                    icon="delete"
                    label={tr('common.delete')}
                    variant="danger"
                    onClick={(event) => { event.stopPropagation(); void handleDelete(prospect) }}
                    id={`Prospects.row.${prospect.id}.delete`}
                  />
                </div>
              ),
            },
          ]}
        />
      )}
      {!loading && data?.length === 0 && (
        <EmptyState
          title={tr('Prospects.empty')}
          titleId="Prospects.empty"
          description={tr('Prospects.subtitle')}
          descriptionId="Prospects.subtitle.empty"
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? tr('Prospects.edit') : tr('Prospects.new')}
        titleId="Prospects.modal.title"
        footer={
          <>
            <IconButton icon="cancel" label={tr('common.cancel')} onClick={() => setModalOpen(false)} id="Prospects.cancel" />
            <IconButton
              icon={editing ? 'save' : 'add'}
              label={editing ? tr('common.save') : tr('common.create')}
              variant="primary"
              onClick={handleSubmit as never}
              disabled={submitting || !form.name.trim()}
              loading={submitting}
              id={editing ? 'Prospects.save' : 'Prospects.create'}
            />
          </>
        }
      >
        <form id="Prospects.form" onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div id="Prospects.formError" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={tr('Prospects.name')} id="Prospects.name" required>
              <Input
                id="Prospects.name.input"
                value={form.name}
                onChange={(event) => setForm({ ...form, name: event.target.value })}
                required
              />
            </Field>
            <Field label={tr('Prospects.kind')} id="Prospects.kind">
              <Select
                id="Prospects.kind.input"
                value={form.kind}
                onChange={(event) => {
                  const kind = event.target.value as ProspectKind
                  setForm({ ...form, kind })
                  setAddSocOpen(kind === 'COMPANY')
                }}
              >
                <option value="PERSON">{tr('Prospects.kind.person')}</option>
                <option value="COMPANY">{tr('Prospects.kind.company')}</option>
              </Select>
            </Field>
            <FlagField id="Prospects.phone" label={tr('Prospects.phone')} valid={phoneValid}>
              <Input
                id="Prospects.phone.input"
                value={form.contactPhone}
                onChange={(event) => setForm({ ...form, contactPhone: event.target.value })}
              />
            </FlagField>
          </div>
          {form.kind === 'COMPANY' && company && (
            <div className="space-y-2">
              <Card id="Prospects.company.details" className="p-3 text-sm text-gray-700">
                  <p id="Prospects.company.details.nom" className="font-semibold text-gray-900">{company.name}</p>
                  {company.gerant && <p id="Prospects.company.details.gerant">Gérant : {company.gerant}</p>}
                  {company.siret && <p id="Prospects.company.details.siret">SIRET : {company.siret}</p>}
                  {company.codeNaf && <p id="Prospects.company.details.naf">Code NAF : {company.codeNaf}</p>}
                  {company.website && <p id="Prospects.company.details.website">Site : {company.website}</p>}
                  {company.address && (
                    <p id="Prospects.company.details.adresse">
                      {[
                        company.address.street,
                        [company.address.zipCode, company.address.city].filter(Boolean).join(' '),
                        company.address.country,
                      ].filter(Boolean).join(', ')}
                    </p>
                  )}
              </Card>
            </div>
          )}
          <FlagField id="Prospects.email" label={tr('Prospects.email')} valid={emailValid}>
            <Input
              id="Prospects.email.input"
              type="email"
              value={form.contactEmail}
              onChange={(event) => setForm({ ...form, contactEmail: event.target.value })}
            />
          </FlagField>
          {form.kind !== 'COMPANY' && (
          <Card id="Prospects.address.card" className="p-4">
            <div className="flex items-center gap-2">
              <h3 id="Prospects.address" className="text-sm font-semibold text-gray-900">
                {tr('Prospects.address')}
              </h3>
              {addressGreen === true && (
                <span id="Prospects.address.valid" className="font-bold text-green-600" title={tr('Prospects.address')}>
                  ✓
                </span>
              )}
              {addressGreen === false && (
                <span id="Prospects.address.warning" className="font-bold text-amber-500" title="Adresse invalide">
                  ⚠
                </span>
              )}
            </div>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <FlagField label={tr('Prospects.country')} id="Prospects.country" valid={countryValid} kind="warning">
                <Input
                  id="Prospects.country.input"
                  list="Prospects.country.suggestions"
                  value={form.country}
                  onChange={(event) => handleCountryChange(event.target.value)}
                />
                <datalist id="Prospects.country.suggestions">
                  {countrySuggestions.map((country) => (
                    <option key={country} value={country.toUpperCase()} />
                  ))}
                </datalist>
              </FlagField>
              <FlagField label={tr('Prospects.postalCode')} id="Prospects.postalCode" valid={postalCodeValid} kind="warning">
                <Input
                  id="Prospects.postalCode.input"
                  value={form.postalCode}
                  onChange={(event) => void handlePostalCodeChange(event.target.value)}
                />
              </FlagField>
              <FlagField label={tr('Prospects.city')} id="Prospects.city" valid={cityFlag} kind="warning">
                <Input
                  id="Prospects.city.input"
                  value={form.city}
                  onChange={(event) => handleCityChange(event.target.value)}
                  onBlur={() => void handleCityBlur()}
                />
              </FlagField>
              <FlagField label={tr('Prospects.street')} id="Prospects.street" valid={streetFlag} kind="warning">
                <div className="relative">
                  <Input
                    id="Prospects.street.input"
                    autoComplete="off"
                    value={form.street}
                    onChange={(event) => handleStreetChange(event.target.value)}
                    onBlur={() => void verifyStreet()}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        void verifyStreet()
                      }
                    }}
                  />
                  {streetSuggestions.length > 0 && (
                    <ul
                      id="Prospects.street.suggestions"
                      className="mt-1 max-h-48 w-full overflow-y-auto rounded-lg border border-gray-200 bg-white shadow"
                    >
                      {streetSuggestions.map((suggestion, index) => (
                        <li key={suggestion}>
                          <button
                            type="button"
                            id={`Prospects.street.suggestion.${index}`}
                            className="block w-full px-3 py-2 text-left text-sm text-gray-700 hover:bg-gray-100"
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => {
                              setForm((previous) => ({ ...previous, street: suggestion }))
                              setStreetSuggestions([])
                              void verifyStreet(suggestion)
                            }}
                          >
                            {suggestion}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </FlagField>
            </div>
          </Card>
          )}
          <Field label={tr('Prospects.notes')} id="Prospects.form.notes">
            <Textarea
              id="Prospects.form.notes.input"
              rows={3}
              value={form.notesText}
              onChange={(event) => setForm({ ...form, notesText: event.target.value })}
            />
          </Field>
        </form>
      </Modal>

      <AddSocModal
        open={addSocOpen}
        onClose={() => setAddSocOpen(false)}
        onCreated={(soc) => void handleCompanyCreated(soc)}
        mode="select"
      />

      <Modal
        open={noteOpen}
        onClose={() => setNoteOpen(false)}
        title={`${tr('Prospects.notes.title')} — ${noteProspect?.name ?? ''}`}
        titleId="Prospects.notes.title"
        size="lg"
        footer={
          <IconButton icon="close" label={tr('common.close')} variant="neutral" onClick={() => setNoteOpen(false)} id="Prospects.notes.close" />
        }
      >
        <form id="Prospects.notes.form" onSubmit={handleAddNote} className="mb-4 space-y-3 rounded-lg border border-gray-200 p-3">
          {noteError && <div id="Prospects.notes.error" className="text-sm text-red-600">{noteError}</div>}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <Field label={tr('Prospects.noteDate')} id="Prospects.noteDate">
              <Input
                id="Prospects.noteDate.input"
                type="date"
                value={noteDate}
                onChange={(event) => setNoteDate(event.target.value)}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label={tr('Prospects.noteContent')} id="Prospects.noteContent">
                <Textarea
                  id="Prospects.noteContent.input"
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
              label={tr('Prospects.addNote')}
              variant="primary"
              type="submit"
              disabled={noteSubmitting}
              loading={noteSubmitting}
              id="Prospects.notes.add"
            />
          </div>
        </form>

        {!noteProspect || noteProspect.notes.length === 0 ? (
          <p id="Prospects.notes.empty" className="text-gray-500">{tr('Prospects.noNotes')}</p>
        ) : (
          <div className="space-y-2">
            {visibleNotes.map((note) => (
              <div id={`Prospects.notes.${note.id}`} key={note.id} className={noteClassName(note)}>
                <div className="flex items-center justify-between gap-2">
                  <span id={`Prospects.notes.${note.id}.date`} className="text-xs font-semibold text-gray-600">{formatDate(note.noteDate)}</span>
                  <IconButton
                    icon="delete"
                    label={tr('common.delete')}
                    variant="danger"
                    onClick={() => void handleDeleteNote(note.id)}
                    id={`Prospects.notes.${note.id}.delete`}
                  />
                </div>
                <p id={`Prospects.notes.${note.id}.content`} className="whitespace-pre-wrap text-sm text-gray-800">{noteText(note)}</p>
                {note.author ? (
                  <p id={`Prospects.notes.${note.id}.author`} className="mt-1 text-xs text-gray-400">{note.author}</p>
                ) : null}
              </div>
            ))}
          </div>
        )}
        {noteProspect && (
          <Pagination
            page={safeNotePage}
            totalPages={noteTotalPages}
            total={noteProspect.notes.length}
            onChange={setNotePage}
            idPrefix="Prospects.notes"
          />
        )}
      </Modal>
    </div>
  )
}
