import { tr } from '../i18n/translate'
import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { clientsApi } from '../api/clients'
import { socsApi } from '../api/socs'
import { ApiError } from '../api/client'
import type { CompanyLookup } from '../api/auth'
import { useAsync } from '../lib/useAsync'
import { isValidEmail, isValidPhone } from '../lib/validation'
import { Card, Field, IconButton, Input, RefreshButton, Select, Textarea } from '../components/ui'
import { Badge, EmptyState, ErrorBlock, LoadingBlock, Modal, PageHeader, Table } from '../components/data'
import { dialog } from '../components/dialog'
import { FlagField } from '../components/FlagField'
import { useSoc } from '../soc/SocContext'
import { NotesTab } from '../components/NotesTab'
import { socToCompanyLookup } from '../soc/socLookup'
import type { ClientDto } from '../api/types'

interface FormState {
  name: string
  address: string
  contactName: string
  contactEmail: string
  contactPhone: string
  notes: string
  socId: string
  socParentId: string
  active: boolean
}

const emptyForm: FormState = {
  name: '',
  address: '',
  contactName: '',
  contactEmail: '',
  contactPhone: '',
  notes: '',
  socId: '',
  socParentId: '',
  active: true,
}

function companyEmail(company: CompanyLookup): string {
  const domain = domainOf(company.website || '')
  return `contact@${domain || (company.name ?? '').toLowerCase().replace(/[^a-z0-9]/gi, '') || 'contact'}`
}

function domainOf(website: string): string {
  try {
    const host = new URL(/^https?:\/\//i.test(website) ? website : `https://${website}`).hostname
    return host.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export function Clients() {
  const { user } = useAuth()
  const { selectedSocId } = useSoc()
  const isAdmin = user?.role === 'ADMIN'
  const canEdit = user?.role === 'ADMIN' || user?.role === 'RESPONSIBLE_SOC'

  const { data, loading, error, reload, setData } = useAsync(
    () => clientsApi.findAll(selectedSocId ?? user?.socId ?? undefined),
    [selectedSocId, user?.socId],
  )
  const { data: allSocs } = useAsync(() => socsApi.findAll(), [])

  const [editing, setEditing] = useState<ClientDto | null>(null)
  const [form, setForm] = useState<FormState>(emptyForm)
  const [modalOpen, setModalOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [companySearch, setCompanySearch] = useState('')
  const [companyEdit, setCompanyEdit] = useState(false)
  const [activeTab, setActiveTab] = useState<'data' | 'notes'>('data')
  const emailValue = form.contactEmail.trim()
  const phoneValue = form.contactPhone.trim()
  const emailValid = emailValue ? isValidEmail(emailValue) : null
  const phoneValid = phoneValue ? isValidPhone(phoneValue) : null
  const formIsValid = form.name.trim() !== '' && form.socId !== ''
  const selectedCompany = (allSocs ?? []).find((soc) => String(soc.id) === form.socId) ?? null
  const filteredCompanies = (allSocs ?? []).filter((soc) =>
    soc.name.toLowerCase().includes(companySearch.trim().toLowerCase()))

  function companyAddress(company: CompanyLookup): string {
    return [
      company.street,
      [company.zipCode, company.city].filter(Boolean).join(' '),
      company.country,
    ].filter(Boolean).join(', ')
  }

  function applyCompany(company: CompanyLookup | null) {
    if (!company) return
    setForm((f) => ({
      ...f,
      name: company.name?.trim() || f.name,
      address: companyAddress(company) || f.address,
      contactName: company.gerant?.trim() || f.contactName,
      contactEmail: companyEmail(company),
      contactPhone: company.tel?.trim() || f.contactPhone,
    }))
  }

  function selectCompany(value: string) {
    setForm((f) => ({ ...f, socId: value }))
    if (!value) return
    const soc = (allSocs ?? []).find((e) => e.id === Number(value))
    applyCompany(soc ? socToCompanyLookup(soc) : null)
  }

  function openCreate() {
    setForm({ ...emptyForm, socParentId: isAdmin ? '' : String(selectedSocId ?? user?.socId ?? '') })
    setEditing(null)
    setFormError(null)
    setCompanySearch('')
    setCompanyEdit(true)
    setActiveTab('data')
    setModalOpen(true)
  }

  function openEdit(client: ClientDto) {
    setForm({
      name: client.name,
      address: client.address ?? '',
      contactName: client.contactName ?? '',
      contactEmail: client.contactEmail ?? '',
      contactPhone: client.contactPhone ?? '',
      notes: client.notes ?? '',
      socId: String(client.soc?.id ?? ''),
      socParentId: String(client.socParent?.id ?? (isAdmin ? '' : selectedSocId ?? user?.socId ?? '')),
      active: client.active,
    })
    setEditing(client)
    setFormError(null)
    setCompanySearch('')
    setCompanyEdit(false)
    setActiveTab('data')
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) {
      setFormError(tr('Clients.nom.obligatoire'))
      return
    }
    if (!form.socId) {
      setFormError(tr('Clients.selectionner.societe.associee'))
      return
    }
    const email = form.contactEmail.trim()
    if (email && !isValidEmail(email)) {
      setFormError(tr('Clients.email.invalid'))
      return
    }
    const phone = form.contactPhone.trim()
    if (phone && !isValidPhone(phone)) {
      setFormError(tr('Clients.phone.invalid'))
      return
    }
    setSubmitting(true)
    setFormError(null)
    try {
      const payload = {
        name: form.name.trim(),
        address: form.address.trim() || null,
        contactName: form.contactName || null,
        contactEmail: form.contactEmail || null,
        contactPhone: form.contactPhone || null,
        notes: form.notes.trim() || null,
        socId: Number(form.socId),
        socParentId: form.socParentId ? Number(form.socParentId) : null,
        active: form.active,
      }
      if (editing) {
        await clientsApi.update(editing.id, payload)
      } else {
        await clientsApi.create(payload)
      }
      setModalOpen(false)
      reload()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setSubmitting(false)
    }
  }

  function handleNotesUpdated(updated: ClientDto) {
    setEditing(updated)
    setData((data ?? []).map((item) => (item.id === updated.id ? updated : item)))
  }

  async function handleDelete(client: ClientDto) {
    if (!(await dialog.confirm(tr('Clients.supprimer.le.client', { name: client.name }), { variant: 'warning', danger: true, okLabel: tr('common.delete') }))) return
    try {
      await clientsApi.delete(client.id)
      setData((data ?? []).filter((c) => c.id !== client.id))
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  return (
    <div>
      <PageHeader
        title={tr('Clients.clients')}
        titleId="Clients.clients"
        count={(data ?? []).length}
        subtitle={tr('Clients.gerez.vos.clients.et.vos.contacts')}
        subtitleId="Clients.gerez.vos.clients.et.vos.contacts"
        actions={
          <>
            <RefreshButton onClick={reload} />
            {canEdit ? (
              <IconButton icon="add" label={tr('Clients.nouveau.client')} variant="new" onClick={openCreate} id="Clients.nouveau.client" />
            ) : null}
          </>
        }
      />

      {error && <ErrorBlock message={error} />}
      {loading && <LoadingBlock />}
      {!loading && data && (
        <Table
          paginate
          rowKey={(c) => c.id}
          onRowClick={canEdit ? openEdit : undefined}
          rows={data}
          columns={[
            {
              key: 'name',
              label: tr('Clients.client'),
              render: (c) => <span id={`Clients.client.${c.id}.name`} className="font-medium text-gray-900">{c.name}</span>,
            },
            {
              key: 'contact',
              label: tr('Clients.contact'),
              render: (c) => (
                <div>
                  {c.contactName ? <p id={`Clients.client.${c.id}.contactName`} className="text-gray-900">{c.contactName}</p> : null}
                  {c.contactEmail && <p id={`Clients.client.${c.id}.contactEmail`} className="text-xs text-gray-500">{c.contactEmail}</p>}
                  {c.contactPhone && <p id={`Clients.client.${c.id}.contactPhone`} className="text-xs text-gray-500">{c.contactPhone}</p>}
                  {!c.contactName && !c.contactEmail && <span id={`Clients.client.${c.id}.contactEmpty`} className="text-gray-400">—</span>}
                </div>
              ),
            },
            {
              key: 'soc',
              label: tr('Clients.societe.associee'),
              render: (c) => <span id={`Clients.client.${c.id}.soc`}>{c.soc?.name ?? '—'}</span>,
            },
            {
              key: 'socParent',
              label: tr('Clients.societe.parente'),
              render: (c) => <span id={`Clients.client.${c.id}.socParent`}>{c.socParent?.name ?? '—'}</span>,
            },
            {
              key: 'notes',
              label: tr('Clients.notes'),
              render: (c) => (
                <span id={`Clients.client.${c.id}.notes`} className="line-clamp-2 max-w-56 text-xs text-gray-500">{c.notes ?? '—'}</span>
              ),
            },
            {
              key: 'active',
              label: tr('common.status'),
              render: (c) => (
                <Badge kind={c.active ? 'success' : 'muted'} id={`Clients.client.${c.id}.active`}>{c.active ? tr('common.active') : tr('common.inactive')}</Badge>
              ),
            },
            {
              key: 'actions',
              label: '',
              render: (c) =>
                canEdit ? (
                  <div className="flex justify-end gap-1">
                    <IconButton
                      icon="edit"
                      label={tr('common.edit')}
                      variant="primary"
                      onClick={(e) => { e.stopPropagation(); openEdit(c) }} id={`Clients.client.${c.id}.edit`} />
                    <IconButton
                      icon="delete"
                      label={tr('common.delete')}
                      variant="danger"
                      onClick={(e) => { e.stopPropagation(); handleDelete(c) }} id={`Clients.client.${c.id}.delete`} />
                  </div>
                ) : (
                  <></>
                ),
            },
          ]}
        />
      )}
      {!loading && data?.length === 0 && (
        <EmptyState
          title={tr('Clients.aucun.client')}
          titleId="Clients.aucun.client"
          description={tr('Clients.ajoutez.votre.premier.client.pour.commencer')}
          descriptionId="Clients.ajoutez.votre.premier.client.pour.commencer"
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `${tr('common.edit')} ${editing.name}` : tr('Clients.nouveau.client')}
        titleId="Clients.modal.title"
        footer={
          activeTab === 'notes' ? (
            <IconButton icon="close" label={tr('common.close')} variant="neutral" onClick={() => setModalOpen(false)} id="Clients.notes.close" />
          ) : (
              <>
                <IconButton icon="cancel" label={tr('common.cancel')} onClick={() => setModalOpen(false)} id="common.cancel" />
                <IconButton
                  icon={editing ? 'save' : 'add'}
                  label={editing ? tr('common.save') : tr('common.create')}
                  variant="primary"
                  onClick={handleSubmit as never}
                  disabled={submitting || !formIsValid} loading={submitting}
                  id={editing ? 'common.save' : 'common.create'}
                />
              </>

          )
        }
      >
        <div className="mb-4 flex flex-wrap gap-2 border-b border-gray-200 pb-2" role="tablist" id="Clients.tabs">
          <button
            type="button"
            role="tab"
            id="Clients.tab.data"
            aria-selected={activeTab === 'data'}
            onClick={() => setActiveTab('data')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === 'data' ? 'bg-brand-600 text-white' : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            {tr('Clients.tab.data')}
          </button>
          <button
            type="button"
            role="tab"
            id="Clients.tab.notes"
            aria-selected={activeTab === 'notes'}
            onClick={() => setActiveTab('notes')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === 'notes' ? 'bg-brand-600 text-white' : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            {tr('Clients.tab.notes')}
          </button>
        </div>
        {activeTab === 'data' ? (
          <div role="tabpanel" id="Clients.tabpanel.data">
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div id="Clients.formError" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {formError}
            </div>
          )}
          <Field label={tr('Clients.societe.associee')} id="Clients.societe.associee" required>
            <div className="flex items-center gap-2">
              <Input
                id="Clients.societe.associee.readonly.input"
                value={selectedCompany?.name ?? ''}
                readOnly
              />
              <label id="Clients.societe.edit.label" className="flex items-center gap-1 whitespace-nowrap text-sm text-gray-700">
                <input
                  id="Clients.societe.edit.input"
                  type="checkbox"
                  checked={companyEdit}
                  onChange={(e) => setCompanyEdit(e.target.checked)}
                />
                Edit
              </label>
            </div>
            {companyEdit && (
              <div className="mt-2 space-y-2">
                <Input
                  id="Clients.societe.recherche.input"
                  placeholder={`${tr('common.searchPlaceholder')} (${tr('Clients.societe.associee')})`}
                  value={companySearch}
                  onChange={(e) => setCompanySearch(e.target.value)}
                />
                <Select id="Clients.societe.associee.select" value={form.socId} onChange={(e) => void selectCompany(e.target.value)}>
                  <option id="Clients.selectionner" value="">{tr('Clients.selectionner')}</option>
                  {filteredCompanies.map((soc) => <option key={soc.id} id={`Clients.societe.associee.option.${soc.id}`} value={soc.id}>{soc.name}</option>)}
                </Select>
              </div>
            )}
          </Field>
          {selectedCompany && (
            <Card id="Clients.societe.details" className="p-3 text-sm text-gray-700">
              <p id="Clients.societe.details.nom" className="font-semibold text-gray-900">{selectedCompany.name}</p>
              {selectedCompany.gerant && <p id="Clients.societe.details.gerant">Gérant : {selectedCompany.gerant}</p>}
              {selectedCompany.siret && <p id="Clients.societe.details.siret">SIRET : {selectedCompany.siret}</p>}
              {selectedCompany.codeNaf && <p id="Clients.societe.details.naf">Code NAF : {selectedCompany.codeNaf}</p>}
              {selectedCompany.website && <p id="Clients.societe.details.website">Site : {selectedCompany.website}</p>}
              {selectedCompany.address && (
                <p id="Clients.societe.details.adresse">
                  {[
                    selectedCompany.address.street,
                    [selectedCompany.address.zipCode, selectedCompany.address.city].filter(Boolean).join(' '),
                    selectedCompany.address.country,
                  ].filter(Boolean).join(', ')}
                </p>
              )}
            </Card>
          )}
          <Field label={tr('Clients.nom.du.client')} id="Clients.nom.du.client" required>
            <Input id="Clients.nom.du.client.input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </Field>
          <Field label={tr('Clients.notes.infos.specifiques.pour.votre.societe')} id="Clients.notes.infos.specifiques.pour.votre.societe">
            <Textarea
              id="Clients.notes.infos.specifiques.pour.votre.societe.textarea"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder={tr('Clients.conditions.particulieres.interlocuteurs.remarques')}
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={tr('Clients.contact')} id="Clients.contact">
              <Input
                id="Clients.contact.input"
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
              />
            </Field>
            <FlagField label={tr('Clients.telephone')} id="Clients.telephone" valid={phoneValid}>
              <Input
                id="Clients.telephone.input"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              />
            </FlagField>
          </div>
          <FlagField label={tr('Clients.e.mail.du.contact')} id="Clients.e.mail.du.contact" valid={emailValid}>
            <Input
              id="Clients.e.mail.du.contact.input"
              type="email"
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
            />
          </FlagField>
          <label id="Clients.client.actif" className="flex items-center gap-2 text-sm text-gray-700">
            <input
              id="Clients.client.actif.checkbox"
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
            />
            {tr('Clients.client.actif')}
          </label>
        </form>
          </div>
        ) : (
          <div role="tabpanel" id="Clients.tabpanel.notes">
            <NotesTab
              prefix="Clients"
              entity={editing}
              notes={editing?.noteHistory ?? []}
              pageSize={user?.pageSize ?? 5}
              addNote={clientsApi.addNote}
              deleteNote={clientsApi.deleteNote}
              onUpdated={handleNotesUpdated}
            />
          </div>
        )}
      </Modal>
    </div>
  )
}
