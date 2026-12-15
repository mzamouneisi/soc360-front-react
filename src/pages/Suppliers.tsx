import { tr } from '../i18n/translate'
import { useState, type FormEvent } from 'react'
import { useAuth } from '../auth/AuthContext'
import { suppliersApi } from '../api/suppliers'
import { socsApi } from '../api/socs'
import { ApiError } from '../api/client'
import type { CompanyLookup } from '../api/auth'
import { useAsync } from '../lib/useAsync'
import { useDynamicTranslate } from '../lib/useDynamicTranslate'
import { isValidEmail, isValidPhone } from '../lib/validation'
import { Card, Field, IconButton, Input, RefreshButton, Select, Textarea } from '../components/ui'
import { Badge, EmptyState, ErrorBlock, LoadingBlock, Modal, PageHeader, Table } from '../components/data'
import { dialog } from '../components/dialog'
import { FlagField } from '../components/FlagField'
import { useSoc } from '../soc/SocContext'
import { NotesTab } from '../components/NotesTab'
import { socToCompanyLookup } from '../soc/socLookup'
import type { SupplierDto } from '../api/types'

interface FormState {
  name: string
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

export function Suppliers() {
  const { user } = useAuth()
  const dt = useDynamicTranslate()
  const { selectedSocId } = useSoc()
  const isAdmin = user?.role === 'ADMIN'
  const canEdit = user?.role === 'ADMIN' || user?.role === 'RESPONSIBLE_SOC'

  const { data, loading, error, reload, setData } = useAsync(
    () => suppliersApi.findAll(selectedSocId ?? user?.socId ?? undefined),
    [selectedSocId, user?.socId],
  )
  const { data: allSocs } = useAsync(() => socsApi.findAll(), [])

  const [editing, setEditing] = useState<SupplierDto | null>(null)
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

  function applyCompany(company: CompanyLookup | null) {
    if (!company) return
    setForm((f) => ({
      ...f,
      name: company.name?.trim() || f.name,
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

  function openEdit(supplier: SupplierDto) {
    setForm({
      name: supplier.name,
      contactName: supplier.contactName ?? '',
      contactEmail: supplier.contactEmail ?? '',
      contactPhone: supplier.contactPhone ?? '',
      notes: supplier.notes ?? '',
      socId: String(supplier.soc?.id ?? ''),
      socParentId: String(supplier.socParent?.id ?? (isAdmin ? '' : selectedSocId ?? user?.socId ?? '')),
      active: supplier.active,
    })
    setEditing(supplier)
    setFormError(null)
    setCompanySearch('')
    setCompanyEdit(false)
    setActiveTab('data')
    setModalOpen(true)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!form.name.trim()) {
      setFormError(tr('Suppliers.nom.obligatoire'))
      return
    }
    if (!form.socId) {
      setFormError(tr('Clients.selectionner.societe.associee'))
      return
    }
    const email = form.contactEmail.trim()
    if (email && !isValidEmail(email)) {
      setFormError(tr('Suppliers.email.invalid'))
      return
    }
    const phone = form.contactPhone.trim()
    if (phone && !isValidPhone(phone)) {
      setFormError(tr('Suppliers.phone.invalid'))
      return
    }
    setSubmitting(true)
    setFormError(null)
    try {
      const payload = {
        name: form.name.trim(),
        contactName: form.contactName || null,
        contactEmail: form.contactEmail || null,
        contactPhone: form.contactPhone || null,
        notes: form.notes.trim() || null,
        socId: Number(form.socId),
        socParentId: form.socParentId ? Number(form.socParentId) : null,
        active: form.active,
      }
      if (editing) {
        await suppliersApi.update(editing.id, payload)
      } else {
        await suppliersApi.create(payload)
      }
      setModalOpen(false)
      reload()
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    } finally {
      setSubmitting(false)
    }
  }

  function handleNotesUpdated(updated: SupplierDto) {
    setEditing(updated)
    setData((data ?? []).map((item) => (item.id === updated.id ? updated : item)))
  }

  async function handleDelete(supplier: SupplierDto) {
    if (!(await dialog.confirm(tr('Suppliers.supprimer.le.fournisseur', { name: supplier.name }), { variant: 'warning', danger: true, okLabel: tr('common.delete') }))) return
    try {
      await suppliersApi.delete(supplier.id)
      setData((data ?? []).filter((s) => s.id !== supplier.id))
    } catch (err) {
      void dialog.error(err instanceof ApiError ? err.message : tr('common.unexpectedError'))
    }
  }

  return (
    <div>
      <PageHeader
        title={tr('Suppliers.fournisseurs')}
        titleId="Suppliers.fournisseurs"
        count={(data ?? []).length}
        subtitle={tr('Suppliers.gerez.vos.fournisseurs.et.vos.contacts')}
        subtitleId="Suppliers.gerez.vos.fournisseurs.et.vos.contacts"
        actions={
          <>
            <RefreshButton onClick={reload} />
            {canEdit ? (
              <IconButton icon="add" label={tr('Suppliers.nouveau.fournisseur')} variant="new" onClick={openCreate} id="Suppliers.nouveau.fournisseur" />
            ) : null}
          </>
        }
      />

      {error && <ErrorBlock message={error} />}
      {loading && <LoadingBlock />}
      {!loading && data && (
        <Table
          paginate
          rowKey={(s) => s.id}
          onRowClick={canEdit ? openEdit : undefined}
          rows={data}
          columns={[
            {
              key: 'name',
              label: tr('Suppliers.fournisseur'),
              render: (s) => <span id={`Suppliers.supplier.${s.id}.name`} className="font-medium text-gray-900">{s.name}</span>,
            },
            {
              key: 'contact',
              label: tr('Suppliers.contact'),
              render: (s) => (
                <div>
                  {s.contactName ? <p id={`Suppliers.supplier.${s.id}.contactName`} className="text-gray-900">{s.contactName}</p> : null}
                  {s.contactEmail && <p id={`Suppliers.supplier.${s.id}.contactEmail`} className="text-xs text-gray-500">{s.contactEmail}</p>}
                  {s.contactPhone && <p id={`Suppliers.supplier.${s.id}.contactPhone`} className="text-xs text-gray-500">{s.contactPhone}</p>}
                  {!s.contactName && !s.contactEmail && <span id={`Suppliers.supplier.${s.id}.contactEmpty`} className="text-gray-400">—</span>}
                </div>
              ),
            },
            {
              key: 'soc',
              label: tr('Suppliers.societe.associee.colonne'),
              render: (s) => <span id={`Suppliers.supplier.${s.id}.soc`}>{s.soc?.name ?? '—'}</span>,
            },
            {
              key: 'socParent',
              label: tr('Clients.societe.parente'),
              render: (s) => <span id={`Suppliers.supplier.${s.id}.socParent`}>{s.socParent?.name ?? '—'}</span>,
            },
            {
              key: 'notes',
              label: tr('Clients.notes'),
              render: (s) => (
                <span id={`Suppliers.supplier.${s.id}.notes`} className="line-clamp-2 max-w-56 text-xs text-gray-500">{s.notes ?? '—'}</span>
              ),
            },
            {
              key: 'active',
              label: tr('common.status'),
              render: (s) => (
                <Badge kind={s.active ? 'success' : 'muted'} id={`Suppliers.supplier.${s.id}.active`}>{dt(s.active ? 'Actif' : 'Inactif')}</Badge>
              ),
            },
            {
              key: 'actions',
              label: '',
              render: (s) =>
                canEdit ? (
                  <div className="flex justify-end gap-1">
                    <IconButton
                      icon="edit"
                      label={tr('common.edit')}
                      onClick={(e) => { e.stopPropagation(); openEdit(s) }} id={`Suppliers.supplier.${s.id}.edit`} />
                    <IconButton
                      icon="delete"
                      label={tr('common.delete')}
                      variant="danger"
                      onClick={(e) => { e.stopPropagation(); handleDelete(s) }} id={`Suppliers.supplier.${s.id}.delete`} />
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
          title={tr('Suppliers.aucun.fournisseur')}
          titleId="Suppliers.aucun.fournisseur"
          description={tr('Suppliers.ajoutez.votre.premier.fournisseur.pour.commencer')}
          descriptionId="Suppliers.ajoutez.votre.premier.fournisseur.pour.commencer"
        />
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `${tr('common.edit')} ${editing.name}` : tr('Suppliers.nouveau.fournisseur')}
        titleId="Suppliers.modal.title"
        footer={
          activeTab === 'notes' ? (
            <IconButton icon="close" label={tr('common.close')} variant="neutral" onClick={() => setModalOpen(false)} id="Suppliers.notes.close" />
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
        <div className="mb-4 flex flex-wrap gap-2 border-b border-gray-200 pb-2" role="tablist" id="Suppliers.tabs">
          <button
            type="button"
            role="tab"
            id="Suppliers.tab.data"
            aria-selected={activeTab === 'data'}
            onClick={() => setActiveTab('data')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === 'data' ? 'bg-brand-600 text-white' : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            {tr('Suppliers.tab.data')}
          </button>
          <button
            type="button"
            role="tab"
            id="Suppliers.tab.notes"
            aria-selected={activeTab === 'notes'}
            onClick={() => setActiveTab('notes')}
            className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
              activeTab === 'notes' ? 'bg-brand-600 text-white' : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            {tr('Suppliers.tab.notes')}
          </button>
        </div>
        {activeTab === 'data' ? (
          <div role="tabpanel" id="Suppliers.tabpanel.data">
        <form onSubmit={handleSubmit} className="space-y-4">
          {formError && (
            <div id="Suppliers.formError" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {formError}
            </div>
          )}
          <Field label={tr('Suppliers.societe.associee')} id="Suppliers.societe.associee" required>
            <div className="flex items-center gap-2">
              <Input
                id="Suppliers.societe.associee.readonly.input"
                value={selectedCompany?.name ?? ''}
                readOnly
              />
              <label id="Suppliers.societe.edit.label" className="flex items-center gap-1 whitespace-nowrap text-sm text-gray-700">
                <input
                  id="Suppliers.societe.edit.input"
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
                  id="Suppliers.societe.recherche.input"
                  placeholder={`${tr('common.searchPlaceholder')} (${tr('Suppliers.societe.associee')})`}
                  value={companySearch}
                  onChange={(e) => setCompanySearch(e.target.value)}
                />
                <Select id="Suppliers.societe.associee.select" value={form.socId} onChange={(e) => void selectCompany(e.target.value)}>
                  <option id="Suppliers.selectionner" value="">{tr('Suppliers.selectionner')}</option>
                  {filteredCompanies.map((soc) => <option key={soc.id} id={`Suppliers.societe.associee.option.${soc.id}`} value={soc.id}>{soc.name}</option>)}
                </Select>
              </div>
            )}
          </Field>
          {selectedCompany && (
            <Card id="Suppliers.societe.details" className="p-3 text-sm text-gray-700">
              <p id="Suppliers.societe.details.nom" className="font-semibold text-gray-900">{selectedCompany.name}</p>
              {selectedCompany.gerant && <p id="Suppliers.societe.details.gerant">Gérant : {selectedCompany.gerant}</p>}
              {selectedCompany.siret && <p id="Suppliers.societe.details.siret">SIRET : {selectedCompany.siret}</p>}
              {selectedCompany.codeNaf && <p id="Suppliers.societe.details.naf">Code NAF : {selectedCompany.codeNaf}</p>}
              {selectedCompany.website && <p id="Suppliers.societe.details.website">Site : {selectedCompany.website}</p>}
              {selectedCompany.address && (
                <p id="Suppliers.societe.details.adresse">
                  {[
                    selectedCompany.address.street,
                    [selectedCompany.address.zipCode, selectedCompany.address.city].filter(Boolean).join(' '),
                    selectedCompany.address.country,
                  ].filter(Boolean).join(', ')}
                </p>
              )}
            </Card>
          )}
          <Field label={tr('Suppliers.nom.du.fournisseur')} id="Suppliers.nom.du.fournisseur" required>
            <Input id="Suppliers.nom.du.fournisseur.input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </Field>
          <Field label={tr('Suppliers.notes.infos.specifiques.pour.votre.societe')} id="Suppliers.notes.infos.specifiques.pour.votre.societe">
            <Textarea
              id="Suppliers.notes.infos.specifiques.pour.votre.societe.textarea"
              rows={2}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder={tr('Suppliers.conditions.particulieres.interlocuteurs.remarques')}
            />
          </Field>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={tr('Suppliers.contact')} id="Suppliers.contact">
              <Input
                id="Suppliers.contact.input"
                value={form.contactName}
                onChange={(e) => setForm({ ...form, contactName: e.target.value })}
              />
            </Field>
            <FlagField label={tr('Suppliers.telephone')} id="Suppliers.telephone" valid={phoneValid}>
              <Input
                id="Suppliers.telephone.input"
                value={form.contactPhone}
                onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
              />
            </FlagField>
          </div>
          <FlagField label={tr('Suppliers.e.mail.du.contact')} id="Suppliers.e.mail.du.contact" valid={emailValid}>
            <Input
              id="Suppliers.e.mail.du.contact.input"
              type="email"
              value={form.contactEmail}
              onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
            />
          </FlagField>
          <label id="Suppliers.fournisseur.actif" className="flex items-center gap-2 text-sm text-gray-700">
            <input
              id="Suppliers.fournisseur.actif.checkbox"
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="h-4 w-4 rounded border-gray-300 text-brand-600 focus:ring-brand-500"
            />
            {tr('Suppliers.fournisseur.actif')}
          </label>
        </form>
          </div>
        ) : (
          <div role="tabpanel" id="Suppliers.tabpanel.notes">
            <NotesTab
              prefix="Suppliers"
              entity={editing}
              notes={editing?.noteHistory ?? []}
              pageSize={user?.pageSize ?? 5}
              addNote={suppliersApi.addNote}
              deleteNote={suppliersApi.deleteNote}
              onUpdated={handleNotesUpdated}
            />
          </div>
        )}
      </Modal>
    </div>
  )
}
