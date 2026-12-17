import { tr } from '../i18n/translate'
import type { CSSProperties, ReactNode } from 'react'
import { useAuth } from '../auth/AuthContext'
import { useSoc } from '../soc/SocContext'
import { Card, RefreshButton } from '../components/ui'
import { Badge, LoadingBlock, ErrorBlock } from '../components/data'
import { dashboardApi } from '../api/dashboard'
import type { DashboardOverview } from '../api/types'
import { useAsync } from '../lib/useAsync'
import { useDynamicTranslate } from '../lib/useDynamicTranslate'
import {
  CRA_STATUS_LABELS,
  NOTE_FRAIS_STATUS_LABELS,
  ROLE_LABELS,
  formatMoney,
  monthLabel,
  statusBadge,
} from '../lib/format'
import { Link } from 'react-router-dom'

const DASH_CARD: CSSProperties = {
  backgroundColor: 'var(--app-card-bg)',
  borderColor: 'var(--app-card-border)',
}

type QuickLinkStat = {
  id: string
  label: string
  value: ReactNode
  valueId: string
  tone?: 'amber' | 'red' | 'default'
}

type QuickLinkItem = {
  id: string
  to: string
  title: string
  description: string
  descriptionId: string
  stats?: QuickLinkStat[]
}

export function Dashboard() {
  const { user } = useAuth()
  const dt = useDynamicTranslate()
  const { selectedSoc, selectedSocId } = useSoc()
  const { data, loading, error, reload } = useAsync(() => dashboardApi.overview(), [selectedSocId], {
    enabled: !!user,
  })

  if (!user) return null

  const activeSocName = selectedSoc?.name ?? user.socName

  const now = new Date()
  const month = now.getMonth() + 1
  const year = now.getFullYear()

  const clientsCard: QuickLinkItem = {
    id: 'Dashboard.clients',
    to: '/clients',
    title: tr('Dashboard.clients'),
    description: tr('Dashboard.gerer.le.portefeuille.clients'),
    descriptionId: 'Dashboard.gerer.le.portefeuille.clients',
    stats: [
      { id: 'Dashboard.clients.actifs.total', label: tr('Dashboard.clients.actifs.total'), value: `${data?.activeClients ?? 0} / ${data?.clientCount ?? 0}`, valueId: 'Dashboard.clients.actifs.total.value' },
      { id: 'Dashboard.clients.nouveaux.mois', label: tr('Dashboard.clients.nouveaux.mois'), value: data?.newClientsThisMonth ?? 0, valueId: 'Dashboard.clients.nouveaux.mois.value' },
      { id: 'Dashboard.clients.avec.mission', label: tr('Dashboard.clients.avec.mission'), value: data?.clientsWithActiveMission ?? 0, valueId: 'Dashboard.clients.avec.mission.value' },
    ],
  }
  const missionsCard: QuickLinkItem = {
    id: 'Dashboard.missions',
    to: '/missions',
    title: tr('Dashboard.missions'),
    description: tr('Dashboard.suivre.les.missions.en.cours'),
    descriptionId: 'Dashboard.suivre.les.missions.en.cours',
    stats: [
      { id: 'Dashboard.missions.en.cours', label: tr('Dashboard.missions.en.cours'), value: data?.activeMissions ?? 0, valueId: 'Dashboard.missions.en.cours.value' },
      { id: 'Dashboard.missions.a.venir', label: tr('Dashboard.missions.a.venir'), value: data?.upcomingMissions ?? 0, valueId: 'Dashboard.missions.a.venir.value' },
      { id: 'Dashboard.missions.ca.mensuel', label: tr('Dashboard.missions.ca.mensuel'), value: formatMoney(data?.missionsMonthlyRevenue ?? 0), valueId: 'Dashboard.missions.ca.mensuel.value' },
    ],
  }
  const projectsCard: QuickLinkItem = {
    id: 'Dashboard.projets',
    to: '/projets',
    title: tr('Dashboard.projets'),
    description: tr('Dashboard.projets.description'),
    descriptionId: 'Dashboard.projets.description',
    stats: [
      { id: 'Dashboard.projets.actifs.total', label: tr('Dashboard.projets.actifs.total'), value: `${data?.activeProjects ?? 0} / ${data?.projectCount ?? 0}`, valueId: 'Dashboard.projets.actifs.total.value' },
      { id: 'Dashboard.projets.clients', label: tr('Dashboard.projets.clients'), value: data?.projectsClientCount ?? 0, valueId: 'Dashboard.projets.clients.value' },
      { id: 'Dashboard.projets.nouveaux.mois', label: tr('Dashboard.projets.nouveaux.mois'), value: data?.newProjectsThisMonth ?? 0, valueId: 'Dashboard.projets.nouveaux.mois.value' },
    ],
  }

  const quickLinks: QuickLinkItem[] = []
  if (user.role === 'ADMIN') {
    quickLinks.push(
      { id: 'Dashboard.base.de.donnees', to: '/tables', title: tr('Dashboard.base.de.donnees'), description: tr('Dashboard.gerer.les.tables.et.relations.sql'), descriptionId: 'Dashboard.gerer.les.tables.et.relations.sql' },
      { id: 'Dashboard.logs.du.serveur', to: '/logs', title: tr('Dashboard.logs.du.serveur'), description: tr('Dashboard.voir.les.dernieres.lignes.du.journal.serveur'), descriptionId: 'Dashboard.voir.les.dernieres.lignes.du.journal.serveur' },
      { id: 'Dashboard.langues', to: '/langues', title: tr('Dashboard.langues'), description: tr('Dashboard.gerer.les.langues.et.les.traductions'), descriptionId: 'Dashboard.gerer.les.langues.et.les.traductions' },
      { id: 'Dashboard.societes.2', to: '/soc/toutes', title: tr('Dashboard.societes'), description: tr('Dashboard.gerer.les.societes'), descriptionId: 'Dashboard.gerer.les.societes' },
      clientsCard,
      missionsCard,
      projectsCard,
      { id: 'nav.billing.2', to: '/facturation', title: tr('nav.billing'), description: tr('Dashboard.gerer.la.facturation'), descriptionId: 'Dashboard.gerer.la.facturation' },
    )
  } else if (user.role === 'CONSULTANT') {
    quickLinks.push(
      { id: 'nav.myActivities.2', to: '/mes-activites', title: tr('nav.myActivities'), description: tr('Dashboard.mes.activites.description'), descriptionId: 'Dashboard.mes.activites.description' },
      { id: 'nav.cra.2', to: '/cras', title: tr('nav.cra'), description: tr('Dashboard.cra.description'), descriptionId: 'Dashboard.cra.description' },
      { id: 'nav.unavailability.2', to: '/indisponibilites', title: tr('nav.unavailability'), description: tr('Dashboard.indisponibilites.description'), descriptionId: 'Dashboard.indisponibilites.description' },
      { id: 'nav.documents.2', to: '/documents', title: tr('nav.documents'), description: tr('Dashboard.documents.description'), descriptionId: 'Dashboard.documents.description' },
    )
  } else {
    quickLinks.push(clientsCard, missionsCard, projectsCard)
    if (user.role === 'MANAGER') {
      quickLinks.push({
        id: 'nav.prospects.2',
        to: '/prospects',
        title: tr('nav.prospects'),
        description: tr('Dashboard.gerer.les.prospects'),
        descriptionId: 'Dashboard.gerer.les.prospects',
      })
    }
  }

  const totalQuickLinkCount = quickLinks.length + (user.role === 'RESPONSIBLE_SOC' ? 1 : 0)
  const quickLinkGridClass =
    totalQuickLinkCount % 3 === 0 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4'

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-900" id="Dashboard.bonjour">
            {tr('Dashboard.bonjour')} {user.firstName} 👋
          </h2>
          <p id="Dashboard.voici.un.apercu.de.votre.activite" className="mt-1 text-sm text-gray-500">
            {tr('Dashboard.voici.un.apercu.de.votre.activite')}
            {activeSocName ? ` ${tr('Dashboard.chez')} ${activeSocName}` : ''} · {monthLabel(month)} {year}.
          </p>
        </div>
        <RefreshButton onClick={reload} />
      </div>

      {loading && <LoadingBlock />}
      {error && <ErrorBlock id="Dashboard.error" message={error} />}

      {data && (
        <>
          {user.role === 'ADMIN' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <StatCard id="Dashboard.utilisateurs" label={tr('Dashboard.utilisateurs')} value={data.totalUsers ?? 0} to="/collaborateurs" />
              <StatCard id="Dashboard.societes" label={tr('Dashboard.societes')} value={data.totalSocs ?? 0} to="/soc" />
              <StatCard id="Dashboard.collaborateurs" label={tr('Dashboard.collaborateurs')} value={data.totalConsultants ?? 0} to="/collaborateurs" />
              <StatCard id="Dashboard.abonnements.actifs" label={tr('Dashboard.abonnements.actifs')} value={data.activeSubscriptions ?? 0} to="/soc" />
              <StatCard id="Dashboard.messages.non.lus" label={tr('Dashboard.messages.non.lus')} value={data.unreadMessages ?? 0} to="/messages" />
              <StatCard id="Dashboard.notifications.non.lues" label={tr('Dashboard.notifications.non.lues')} value={data.unreadNotifications ?? 0} to="/parametres-notifications" />
            </div>
          )}

          {(user.role === 'RESPONSIBLE_SOC' || user.role === 'MANAGER') && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <CollaboratorsCard
                activeCount={data.activeCollaborators ?? 0}
                totalCount={user.role === 'MANAGER' ? (data.consultants ?? 0) : (data.totalConsultants ?? 0)}
                managedCount={data.consultants ?? 0}
                totalConsultants={data.totalConsultants ?? 0}
                newThisMonth={data.newCollaboratorsThisMonth ?? 0}
                craToRemind={data.craToRemind ?? 0}
                absentToday={data.absentToday ?? 0}
              />
              <PendingNotesFraisCard
                pendingCount={data.pendingNoteFrais ?? 0}
                pendingAmount={data.pendingNoteFraisAmount ?? 0}
                yearTotal={data.noteFraisYearTotal ?? 0}
              />
              <CraYearCard data={data} />
              <CommunicationCard
                unreadMessages={data.unreadMessages ?? 0}
                unreadNotifications={data.unreadNotifications ?? 0}
              />
            </div>
          )}

          {user.role === 'CONSULTANT' && (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Card id="Dashboard.card.myCra" className="p-5" style={DASH_CARD}>
                <div className="flex items-center justify-between">
                  <p id="Dashboard.mon.cra.du.mois" className="text-sm font-medium text-gray-500">{tr('Dashboard.mon.cra.du.mois')}</p>
                  {data.craStatus && (
                    <Badge id="Dashboard.myCra.status" kind={statusBadge(data.craStatus)}>
                      {dt(CRA_STATUS_LABELS[data.craStatus] ?? data.craStatus)}
                    </Badge>
                  )}
                </div>
                <div className="mt-3 flex items-end gap-6">
                  <div>
                    <p id="Dashboard.myCra.hours" className="text-2xl font-bold text-gray-900">
                      {data.craTotalHours ?? 0} {tr('Dashboard.h')}
                    </p>
                    <p id="Dashboard.heures" className="text-xs text-gray-500">{tr('Dashboard.heures')}</p>
                  </div>
                  <div>
                    <p id="Dashboard.myCra.days" className="text-2xl font-bold text-gray-900">
                      {data.craTotalDays ?? 0} {tr('Dashboard.j')}
                    </p>
                    <p id="Dashboard.jours.travailles" className="text-xs text-gray-500">{tr('Dashboard.jours.travailles')}</p>
                  </div>
                </div>
                <Link
                  id="Dashboard.ouvrir.mon.cra"
                  to="/cras"
                  className="mt-4 inline-block text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  {tr('Dashboard.ouvrir.mon.cra')}
                </Link>
              </Card>

              <Card id="Dashboard.card.myNotes" className="p-5" style={DASH_CARD}>
                <div className="flex items-center justify-between">
                  <p id="Dashboard.ma.note.de.frais.du.mois" className="text-sm font-medium text-gray-500">{tr('Dashboard.ma.note.de.frais.du.mois')}</p>
                  {data.noteFraisStatus && (
                    <Badge id="Dashboard.myNotes.status" kind={statusBadge(data.noteFraisStatus)}>
                      {dt(NOTE_FRAIS_STATUS_LABELS[data.noteFraisStatus] ?? data.noteFraisStatus)}
                    </Badge>
                  )}
                </div>
                <p id="Dashboard.myNotes.total" className="mt-3 text-2xl font-bold text-gray-900">
                  {data.noteFraisTotal ? formatMoney(data.noteFraisTotal) : '—'}
                </p>
                <p id="Dashboard.nombre.de.notes" className="mt-1 text-xs text-gray-500">
                  {tr('Dashboard.nombre.de.notes', { count: data.noteFraisCount ?? 0 })}
                </p>
                <Link
                  id="Dashboard.gerer.mes.notes.de.frais"
                  to="/notes-frais"
                  className="mt-4 inline-block text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  {tr('Dashboard.gerer.mes.notes.de.frais')}
                </Link>
              </Card>

              <CommunicationCard
                unreadMessages={data.unreadMessages ?? 0}
                unreadNotifications={data.unreadNotifications ?? 0}
              />
            </div>
          )}

          {quickLinks.length > 0 && (
            <div className="space-y-3">
              <h3 id="Dashboard.acces.rapides" className="text-lg font-semibold text-gray-900">
                {tr('Dashboard.acces.rapides')}
              </h3>
              <div className={`grid grid-cols-1 gap-4 ${quickLinkGridClass}`}>
                {user.role === 'RESPONSIBLE_SOC' && (
                  <BillingSummaryCard
                    quoteCount={data.billingQuoteCount ?? 0}
                    pendingQuoteCount={data.billingPendingQuoteCount ?? 0}
                    invoiceCount={data.billingInvoiceCount ?? 0}
                    unpaidAmount={data.billingUnpaidAmount ?? 0}
                    overdueCount={data.billingOverdueInvoiceCount ?? 0}
                  />
                )}
                {quickLinks.map((item) => (
                  <QuickLink
                    key={item.id}
                    id={item.id}
                    to={item.to}
                    title={item.title}
                    description={item.description}
                    descriptionId={item.descriptionId}
                    stats={item.stats}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}

      <Card id="Dashboard.profile" className="p-5" style={DASH_CARD}>
        <h3 className="text-lg font-semibold text-gray-900" id="Dashboard.mon.profil">{tr('Dashboard.mon.profil')}</h3>
        <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <InfoRow id="Dashboard.nom" label={tr('Dashboard.nom')} value={`${user.firstName} ${user.lastName}`} />
          <InfoRow id="Dashboard.e.mail" label={tr('Dashboard.e.mail')} value={user.email} />
          <InfoRow id="Dashboard.role" label={tr('Dashboard.role')} value={dt(ROLE_LABELS[user.role])} />
          <InfoRow id="Dashboard.societe" label={tr('Dashboard.societe')} value={activeSocName ?? '—'} />
          <InfoRow id="Dashboard.telephone" label={tr('Dashboard.telephone')} value={user.phone ?? '—'} />
          <InfoRow id="Dashboard.identifiant" label={tr('Dashboard.identifiant')} value={user.username} />
        </dl>
      </Card>
    </div>
  )
}

function CollaboratorsCard({
  activeCount,
  totalCount,
  managedCount,
  totalConsultants,
  newThisMonth,
  craToRemind,
  absentToday,
}: {
  activeCount: number
  totalCount: number
  managedCount: number
  totalConsultants: number
  newThisMonth: number
  craToRemind: number
  absentToday: number
}) {
  return (
    <Link id="Dashboard.collaborateurs.2.link" to="/collaborateurs" title={tr('Dashboard.collaborateurs.title')} className="block h-full">
      <Card id="Dashboard.collaborateurs.2.card" className="h-full p-5 transition hover:shadow-md" style={DASH_CARD}>
        <p id="Dashboard.collaborateurs.2" className="text-sm font-bold text-gray-900">{tr('Dashboard.collaborateurs')}</p>
        <p id="Dashboard.activeCollaborators.value" className="mt-2 text-3xl font-bold text-gray-900">
          {activeCount} / {totalCount}
        </p>
        <p id="Dashboard.collaborateurs.actifs.total" className="text-xs text-gray-500">
          {tr('Dashboard.collaborateurs.actifs.total')}
        </p>
        <dl className="mt-3 space-y-2 border-t border-gray-100 pt-3">
          <div className="flex items-center justify-between gap-2">
            <dt id="Dashboard.collaborateurs.equipe" className="text-sm text-gray-600">{tr('Dashboard.collaborateurs.equipe')}</dt>
            <dd id="Dashboard.collaborateurs.2.value" className="text-sm font-bold text-gray-900">
              {managedCount} / {totalConsultants}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt id="Dashboard.collaborateurs.nouveaux.mois" className="text-sm text-gray-600">{tr('Dashboard.collaborateurs.nouveaux.mois')}</dt>
            <dd id="Dashboard.newCollaboratorsThisMonth.value" className="text-sm font-bold text-gray-900">{newThisMonth}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt id="Dashboard.collaborateurs.cra.a.relancer" className="text-sm text-gray-600">{tr('Dashboard.collaborateurs.cra.a.relancer')}</dt>
            <dd id="Dashboard.craToRemind.value" className={craToRemind > 0 ? 'text-sm font-bold text-amber-600' : 'text-sm font-bold text-gray-900'}>
              {craToRemind}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt id="Dashboard.collaborateurs.absents.aujourdhui" className="text-sm text-gray-600">{tr('Dashboard.collaborateurs.absents.aujourdhui')}</dt>
            <dd id="Dashboard.absentToday.value" className={absentToday > 0 ? 'text-sm font-bold text-red-600' : 'text-sm font-bold text-gray-900'}>
              {absentToday}
            </dd>
          </div>
        </dl>
      </Card>
    </Link>
  )
}

function BillingSummaryCard({
  quoteCount,
  pendingQuoteCount,
  invoiceCount,
  unpaidAmount,
  overdueCount,
}: {
  quoteCount: number
  pendingQuoteCount: number
  invoiceCount: number
  unpaidAmount: number
  overdueCount: number
}) {
  return (
    <Link id="Dashboard.devisFactures.link" to="/devis-factures" className="block h-full">
      <Card id="Dashboard.devisFactures.card" className="h-full p-5 transition hover:border-brand-300 hover:shadow-md" style={DASH_CARD}>
        <p id="Dashboard.devisFactures" className="font-semibold text-gray-900">Devis & Factures</p>
        <p id="Dashboard.devisFactures.description" className="mt-1 text-sm text-gray-500">
          Créer et suivre les devis, factures et paiements
        </p>
        <dl className="mt-3 space-y-2 border-t border-gray-100 pt-3">
          <div className="flex items-center justify-between gap-2">
            <dt id="Dashboard.devisFactures.pendingQuotes" className="text-sm text-gray-600">{tr('Dashboard.devisFactures.pendingQuotes')}</dt>
            <dd id="Dashboard.devisFactures.pendingQuotes.value" className="text-sm font-bold text-amber-600">
              {pendingQuoteCount} / {quoteCount}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt id="Dashboard.devisFactures.invoices" className="text-sm text-gray-600">{tr('Dashboard.devisFactures.invoices')}</dt>
            <dd id="Dashboard.devisFactures.invoices.value" className="text-sm font-bold text-gray-900">{invoiceCount}</dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt id="Dashboard.devisFactures.unpaidInvoices" className="text-sm text-gray-600">{tr('Dashboard.devisFactures.unpaidInvoices')}</dt>
            <dd
              id="Dashboard.devisFactures.unpaidInvoices.value"
              className={`text-sm font-bold ${unpaidAmount > 0 ? 'text-red-600' : 'text-gray-900'}`}
            >
              {formatMoney(unpaidAmount)}
            </dd>
          </div>
          <div className="flex items-center justify-between gap-2">
            <dt id="Dashboard.devisFactures.overdueInvoices" className="text-sm text-gray-600">{tr('Dashboard.devisFactures.overdueInvoices')}</dt>
            <dd
              id="Dashboard.devisFactures.overdueInvoices.value"
              className={`text-sm font-bold ${overdueCount > 0 ? 'text-red-600' : 'text-gray-900'}`}
            >
              {overdueCount}
            </dd>
          </div>
        </dl>
      </Card>
    </Link>
  )
}

function PendingNotesFraisCard({
  pendingCount,
  pendingAmount,
  yearTotal,
}: {
  pendingCount: number
  pendingAmount: number
  yearTotal: number
}) {
  return (
    <Link id="Dashboard.notes.de.frais.link" to="/notes-frais">
      <Card id="Dashboard.card.notesFrais" className="p-5 transition hover:shadow-md" style={DASH_CARD}>
        <p id="Dashboard.notes.de.frais" className="text-sm font-bold text-gray-900">{tr('Dashboard.notes.de.frais')}</p>
        <p id="Dashboard.pendingNoteFrais.value" className="mt-2 text-3xl font-bold text-gray-900">{pendingCount}</p>
        <p id="Dashboard.notes.de.frais.en.attente" className="text-xs text-gray-500">{tr('Dashboard.notes.de.frais.en.attente')}</p>
        <dl className="mt-3 space-y-2 border-t border-gray-100 pt-3">
          <div className="flex items-center justify-between">
            <dt id="Dashboard.montant.en.attente" className="text-sm font-medium text-gray-600">{tr('Dashboard.montant.en.attente')}</dt>
            <dd id="Dashboard.pendingNoteFraisAmount.value" className="text-sm font-bold text-amber-600">
              {formatMoney(pendingAmount)}
            </dd>
          </div>
          <div className="flex items-center justify-between">
            <dt id="Dashboard.cette.annee" className="text-sm font-medium text-gray-600">{tr('Dashboard.cette.annee')}</dt>
            <dd id="Dashboard.noteFraisYearTotal.value" className="text-sm font-bold text-gray-900">{yearTotal}</dd>
          </div>
        </dl>
        <span id="Dashboard.gerer.les.notes.de.frais" className="mt-4 inline-block text-sm font-medium text-brand-600">
          {tr('Dashboard.gerer.les.notes.de.frais')}
        </span>
      </Card>
    </Link>
  )
}

function CraYearCard({ data }: { data: DashboardOverview }) {
  return (
    <Card id="Dashboard.card.craYear" className="p-5" style={DASH_CARD}>
      <p id="Dashboard.cra.cette.annee" className="text-sm font-bold text-gray-900">{tr('Dashboard.cra.cette.annee')}</p>
      <p id="Dashboard.craYear.value" className="mt-2 text-3xl font-bold text-gray-900">{data.craYearTotal ?? 0}</p>
      <dl className="mt-3 space-y-2 border-t border-gray-100 pt-3">
        <div className="flex items-center justify-between">
          <dt id="Dashboard.en.attente.de.validation" className="text-sm font-medium text-gray-600">{tr('Dashboard.en.attente.de.validation')}</dt>
          <dd id="Dashboard.craYear.submitted" className="text-sm font-bold text-amber-600">
            {data.craYearSubmitted ?? 0}
          </dd>
        </div>
        <div className="flex items-center justify-between">
          <dt id="Dashboard.valides" className="text-sm font-medium text-gray-600">{tr('Dashboard.valides')}</dt>
          <dd id="Dashboard.craYear.validated" className="text-sm font-bold text-green-600">
            {data.craYearValidated ?? 0}
          </dd>
        </div>
        <div className="flex items-center justify-between">
          <dt id="Dashboard.rejetes" className="text-sm font-medium text-gray-600">{tr('Dashboard.rejetes')}</dt>
          <dd id="Dashboard.craYear.rejected" className="text-sm font-bold text-red-600">
            {data.craYearRejected ?? 0}
          </dd>
        </div>
      </dl>
      <Link
        id="Dashboard.voir.les.cra"
        to="/cras"
        className="mt-4 inline-block text-sm font-medium text-brand-600 hover:text-brand-700"
      >
        {tr('Dashboard.voir.les.cra')}
      </Link>
    </Card>
  )
}

function CommunicationCard({
  unreadMessages,
  unreadNotifications,
}: {
  unreadMessages: number
  unreadNotifications: number
}) {
  return (
    <Card id="Dashboard.card.communication" className="p-5" style={DASH_CARD}>
      <p id="Dashboard.communication" className="text-sm font-bold text-gray-900">{tr('Dashboard.communication')}</p>
      <dl className="mt-3 space-y-2 border-t border-gray-100 pt-3">
        <div className="flex items-center justify-between">
          <dt id="Dashboard.messages.non.lus" className="text-sm font-medium text-gray-600">{tr('Dashboard.messages.non.lus')}</dt>
          <dd id="Dashboard.messages.non.lus.value" className="text-sm font-bold text-gray-900">{unreadMessages}</dd>
        </div>
        <div className="flex items-center justify-between">
          <dt id="Dashboard.notifications.non.lues" className="text-sm font-medium text-gray-600">{tr('Dashboard.notifications.non.lues')}</dt>
          <dd id="Dashboard.notifications.non.lues.value" className="text-sm font-bold text-gray-900">{unreadNotifications}</dd>
        </div>
      </dl>
      <Link
        id="Dashboard.voir.les.messages"
        to="/messages"
        className="mt-4 inline-block text-sm font-medium text-brand-600 hover:text-brand-700"
      >
        {tr('Dashboard.voir.les.messages')}
      </Link>
    </Card>
  )
}

function StatCard({ label, value, to, id, title }: { label: string; value: number | string; to?: string; id?: string; title?: string }) {
  const card = (
    <Card id={id ? `${id}.card` : undefined} className="p-5 transition hover:shadow-md" style={DASH_CARD}>
      <p id={id} className="text-sm font-medium text-gray-500">{label}</p>
      <p id={id ? `${id}.value` : undefined} className="mt-2 text-3xl font-bold text-gray-900">{value}</p>
    </Card>
  )
  if (!to) return card
  return (
    <Link id={id ? `${id}.link` : undefined} to={to} title={title}>
      {card}
    </Link>
  )
}

function QuickLink({
  to,
  title,
  description,
  id,
  descriptionId,
  stats,
}: {
  to: string
  title: string
  description: string
  id?: string
  descriptionId?: string
  stats?: QuickLinkStat[]
}) {
  return (
    <Link id={id ? `${id}.link` : undefined} to={to} className="block h-full">
      <Card id={id ? `${id}.card` : undefined} className="h-full p-5 transition hover:border-brand-300 hover:shadow-md" style={DASH_CARD}>
        <p id={id} className="font-semibold text-gray-900">{title}</p>
        <p id={descriptionId} className="mt-1 text-sm text-gray-500">{description}</p>
        {stats && stats.length > 0 && (
          <dl className="mt-3 space-y-2 border-t border-gray-100 pt-3">
            {stats.map((stat) => (
              <div className="flex items-center justify-between gap-2" key={stat.id}>
                <dt id={stat.id} className="text-sm text-gray-600">{stat.label}</dt>
                <dd
                  id={stat.valueId}
                  className={
                    stat.tone === 'red'
                      ? 'text-sm font-bold text-red-600'
                      : stat.tone === 'amber'
                        ? 'text-sm font-bold text-amber-600'
                        : 'text-sm font-bold text-gray-900'
                  }
                >
                  {stat.value}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </Card>
    </Link>
  )
}

function InfoRow({ label, value, id }: { label: string; value: string; id?: string }) {
  return (
    <div>
      <dt id={id} className="text-sm text-gray-500">{label}</dt>
      <dd id={id ? `${id}.value` : undefined} className="text-sm font-medium text-gray-900">{value}</dd>
    </div>
  )
}
