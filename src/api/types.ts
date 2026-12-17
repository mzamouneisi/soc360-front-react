export type Role = 'ADMIN' | 'RESPONSIBLE_SOC' | 'MANAGER' | 'CONSULTANT'

export type CraStatus = 'DRAFT' | 'SUBMITTED' | 'PENDING_SEND' | 'VALIDATED' | 'VALREJ' | 'REJECTED' | 'CANCELLED'

export type DayType =
  | 'WORKED'
  | 'WEEKEND'
  | 'PUBLIC_HOLIDAY'
  | 'LEAVE'
  | 'SICK_LEAVE'
  | 'OTHER'
  | 'BEFORE_HIRE'

export type NoteFraisStatus = 'DRAFT' | 'SUBMITTED' | 'VALIDATED' | 'REJECTED' | 'PAID'

export type UnavailabilityStatus = 'DRAFT' | 'SUBMITTED' | 'VALIDATED' | 'REJECTED' | 'CANCELLED'

/**
 * Libellé du type d'indisponibilité, issu de la table de paramètres de la société
 * (« Types d'indisponibilités »). Les codes historiques (CONGE_PAYE, …) restent acceptés.
 */
export type UnavailabilityType = string

export type PaymentMethod = 'CARD' | 'PAYPAL' | 'TRANSFER' | 'CHECK' | 'OTHER'

export type SubscriptionStatus = 'TRIAL' | 'ACTIVE' | 'SUSPENDED' | 'EXPIRED' | 'CANCELLED'

export type TicketStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED'

export type TicketPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'

export type NotificationType = 'INFO' | 'SUCCESS' | 'WARNING' | 'ERROR'

export interface PageResponse<T> {
  items: T[]
  total: number
  page: number
  size: number
  totalPages: number
}

export interface SocLiteDto {
  id: number
  name: string
  hasLogo?: boolean
  website?: string | null
  vatRate?: number | null
  country?: string | null
  currency?: string | null
}

export interface AddSocPayload {
  socName: string
  description?: string | null
  infosWeb?: string | null
  siret?: string | null
  codeNaf?: string | null
  urssaf?: string | null
  gerant?: string | null
  categorieEntreprise?: string | null
  dateCreation?: string | null
  dateFermeture?: string | null
  website?: string | null
  street?: string | null
  zipCode?: string | null
  city?: string | null
  country?: string | null
  mine?: boolean
}

export interface ManagerInfo {
  id: number
  fullName: string
  username: string
  email: string
  phone: string | null
  role: string | null
}

export interface UserDto {
  id: number
  username: string
  email: string
  firstName: string
  lastName: string
  phone: string | null
  role: Role
  active: boolean
  socId: number | null
  socName: string | null
  consultantId: number | null
  hireDate?: string | null
  mustChangePassword: boolean
  lastLoginAt: string | null
  fontSize: number
  theme: string
  tableHeaderColor: string
  tableHeaderTextColor: string
  tableBorderColor: string
  tableHeaderFontSize: number
  formHeaderBackgroundColor: string
  formHeaderTextColor: string
  formHeaderFontSize: number
  formLabelTextColor: string
  formLabelFontSize: number
  pageSize: number
  language: string | null
  buttonSmallWidth: number
  buttonLargeWidth: number
  buttonSaveColor: string
  buttonDeleteColor: string
  buttonCancelColor: string
  buttonCancelTextColor: string
  buttonSubmitColor: string
  buttonSubmitTextColor: string
  buttonHistoryColor: string
  buttonHistoryTextColor: string
  buttonOkColor: string
  buttonOkTextColor: string
  buttonNewColor: string
  buttonNewTextColor: string
  buttonDisableColor: string
  buttonDisableTextColor: string
  backgroundColor: string
  manager: ManagerInfo | null
  hasPhoto?: boolean
  employee?: boolean
}

export interface AuthResponse {
  token: string
  user: UserDto
}

export interface ResetResponse {
  message: string
}

export interface EmailSentResponse {
  message: string
}

export interface ConnectionDto {
  id: number
  loginTime: string
  ipAddress: string
  userAgent: string
  success: boolean
  role: string | null
}

export interface Address {
  street?: string | null
  zipCode?: string | null
  city?: string | null
  country?: string | null
}

export interface SocDto {
  id: number
  name: string
  description?: string | null
  infosWeb?: string | null
  siret?: string | null
  codeNaf?: string | null
  urssaf?: string | null
  gerant?: string | null
  categorieEntreprise?: string | null
  dateCreation?: string | null
  dateFermeture?: string | null
  website?: string | null
  address?: Address | null
  currency?: string | null
  invoiceAccessDays?: number | null
  quoteValidityDays?: number | null
  leaveDayColor?: string | null
  weekendColor?: string | null
  vatRate?: number | null
  hasLogo?: boolean
  logoFilename?: string | null
  logoMimeType?: string | null
}

export interface SubscriptionDto {
  id: number
  plan: string
  status: SubscriptionStatus
  startDate: string
  trialEndDate?: string | null
  endDate?: string | null
  monthlyPrice: number
  autoRenew?: boolean
  renewalMonths?: number | null
  stripeSubscriptionId?: string | null
}

export interface PaymentDto {
  id: number
  amount: number
  paymentDate: string
  method: PaymentMethod
  reference?: string | null
  periodMonths?: number | null
  invoiceNumber?: string | null
  invoiceSentAt?: string | null
  simulated: boolean
}

export interface PaymentConfigDto {
  id: number
  cardEnabled: boolean
  paypalEnabled: boolean
  cardProvider: string
  cardPublicKey: string | null
  cardSecretConfigured: boolean
  cardWebhookConfigured: boolean
  paypalClientId: string | null
  paypalSecretConfigured: boolean
  paypalMode: string
  bankAccountHolder: string | null
  bankRib: string | null
  bankIban: string | null
  bankBic: string | null
  bankSheetUrl: string | null
  trialEnabled: boolean
  billingEnabled: boolean
  realPaymentEnabled: boolean
  currency: string
  monthlyPrice: number
  price1Month: number | null
  price3Months: number | null
  price6Months: number | null
  price12Months: number | null
  testPanelEnabled: boolean
  stripeTestInterval: string | null
  updatedAt: string
}

export interface PaymentConfigRequest {
  cardEnabled: boolean
  paypalEnabled: boolean
  cardProvider: string
  cardPublicKey: string | null
  cardSecretKey: string | null
  cardWebhookSecret: string | null
  paypalClientId: string | null
  paypalSecret: string | null
  paypalMode: string
  bankAccountHolder?: string | null
  bankRib?: string | null
  bankIban?: string | null
  bankBic?: string | null
  trialEnabled: boolean
  billingEnabled: boolean
  currency: string
  monthlyPrice: number
  price1Month?: number | null
  price3Months?: number | null
  price6Months?: number | null
  price12Months?: number | null
}

export interface SocPaymentCardDto {
  id: number
  holder: string
  brand: string
  last4: string
  expiryMonth: number
  expiryYear: number
  active: boolean
  defaultCard: boolean
  updatedAt: string
}

export interface SocPaymentCardRequest {
  holder: string
  number: string
  expiryMonth: number
  expiryYear: number
  cvc: string
}

export interface PaymentOptionsDto {
  cardEnabled: boolean
  paypalEnabled: boolean
  billingEnabled: boolean
  realPaymentEnabled: boolean
  currency: string
  testPanelEnabled: boolean
  stripeTestInterval: string | null
}

export interface PaymentConfigHistoryDto {
  id: number
  changedBy: string | null
  beforeState: string | null
  afterState: string | null
  changedAt: string
}

export interface OverlapGroupDto {
  keepId: number
  removeIds: number[]
}

export interface OverlapInfoDto {
  hasOverlaps: boolean
  groups: OverlapGroupDto[]
}

export interface SubscriptionPaymentResultDto {
  id: number
  amount: number
  paymentDate: string
  method: PaymentMethod
  reference: string | null
  periodMonths: number
  invoiceNumber: string
  invoiceSentAt: string | null
}

export interface SocDetailDto {
  soc: SocDto
  subscriptions: SubscriptionDto[]
  payments: PaymentDto[]
}

export interface ConsultantDto {
  id: number
  username: string
  email: string
  firstName: string
  lastName: string
  phone: string | null
  role: string
  active: boolean
  socId: number | null
  socName: string | null
  managerId: number | null
  managerName: string | null
  position: string | null
  hireDate: string | null
  birthDate: string | null
  socialNumber: string | null
  salary: number | null
  currency: string | null
  nationality: string | null
  emergencyContact: string | null
  mustChangePassword: boolean
  lastLoginAt: string | null
  address: string | null
  statutProfessionnel: string | null
  positionProfessionnelle: string | null
  coefficient: string | null
  matricule: string | null
  modePaiement: string | null
  employee: boolean
  hasPhoto: boolean
  photoContentType?: string | null
  photoSize?: number | null
  rttEligible: boolean
  rttEligibleDate: string | null
  note?: string | null
  urlLinkedin?: string | null
}

export interface ConsultantRequest {
  firstName: string
  lastName: string
  email?: string | null
  phone?: string | null
  position?: string | null
  hireDate?: string | null
  birthDate?: string | null
  socialNumber?: string | null
  salary?: number | null
  currency?: string | null
  nationality?: string | null
  emergencyContact?: string | null
  socId: number
  managerId?: number | null
  username?: string | null
  password?: string | null
  role?: string
  active?: boolean | null
  address?: string | null
  statutProfessionnel?: string | null
  positionProfessionnelle?: string | null
  coefficient?: string | null
  matricule?: string | null
  modePaiement?: string | null
  employee?: boolean | null
  rttEligible?: boolean | null
  rttEligibleDate?: string | null
  note?: string | null
  urlLinkedin?: string | null
}

export interface ConsultantSummary {
  id: number
  fullName: string
  position: string
  email: string
  hireDate?: string | null
}

export interface CollaboratorSummary {
  id: number
  fullName: string
  position: string | null
  email: string | null
  role: Role
  employee: boolean
  socId: number | null
  socName: string | null
}

export interface ManagerSummary {
  id: number
  fullName: string
  position: string
}

export interface HistoConsultantDto {
  id: number
  consultantId: number | null
  consultantName: string
  userId: number | null
  userName: string
  dateMaj: string | null
  action: string
  infosAvant: string | null
  infosApres: string | null
  diff: string | null
}
export interface ClientDto {
  id: number
  name: string
  address: string | null
  contactName: string | null
  contactEmail: string | null
  contactPhone: string | null
  notes?: string | null
  soc?: { id: number; name: string } | null
  socParent?: { id: number; name: string } | null
  active: boolean
  lastNoteDate: string | null
  noteHistory: ProspectNoteDto[]
}

export interface ClientRequest {
  name: string
  address?: string | null
  contactName?: string | null
  contactEmail?: string | null
  contactPhone?: string | null
  notes?: string | null
  socId?: number | null
  socParentId?: number | null
  active: boolean
}

export interface SupplierDto {
  id: number
  name: string
  contactName: string | null
  contactEmail: string | null
  contactPhone: string | null
  notes?: string | null
  soc?: { id: number; name: string } | null
  socParent?: { id: number; name: string } | null
  active: boolean
  lastNoteDate: string | null
  noteHistory: ProspectNoteDto[]
}

export interface SupplierRequest {
  name: string
  contactName?: string | null
  contactEmail?: string | null
  contactPhone?: string | null
  notes?: string | null
  socId?: number | null
  socParentId?: number | null
  active: boolean
}

export interface ProjectDto {
  id: number
  name: string
  description: string | null
  location: string | null
  client?: { id: number; name: string } | null
  soc?: { id: number; name: string } | null
  startDate: string | null
  endDate: string | null
  dailyRate: number | null
  currency: string | null
  active: boolean
}

export interface ProjectDependencyDto {
  type: string
  label: string
}

export interface ProjectRequest {
  name: string
  description?: string | null
  location?: string | null
  clientId: number
  socId: number
  startDate?: string | null
  endDate?: string | null
  dailyRate?: number | null
  currency?: string | null
  active: boolean
}

export interface ActivityTypeDto {
  id: number
  code: string
  labelFr: string
  labelEn?: string | null
  labelAr?: string | null
  color?: string | null
  active: boolean
  socId: number
  socName: string | null
}

export interface ActivityTypeRequest {
  socId: number
  code: string
  labelFr: string
  labelEn?: string | null
  labelAr?: string | null
  color?: string | null
  active: boolean
}

export interface ActivityDto {
  id: number
  name: string
  description: string | null
  price: number
  currency: string
  startDate: string | null
  endDate: string | null
  type?: { id: number; code: string; labelFr: string; color?: string | null } | null
  project?: { id: number; name: string; clientId?: number | null; clientName?: string | null } | null
  consultant?: { id: number; firstName: string; lastName: string } | null
  soc?: { id: number; name: string } | null
  active: boolean
  regie: boolean
  indispo: boolean
  weekendAllowed: boolean
  holidayAllowed: boolean
}

export interface ActivityRequest {
  name: string
  description?: string | null
  price: number
  currency?: string | null
  startDate?: string | null
  endDate?: string | null
  typeId: number
  projectId?: number | null
  consultantId?: number | null
  socId: number
  active: boolean
  regie?: boolean | null
  indispo?: boolean
  weekendAllowed?: boolean
  holidayAllowed?: boolean
}

export type HalfDay = 'AM' | 'PM'

export type DayPart = 'ALL' | 'AM' | 'PM'

export interface CraDayActivityDto {
  id: number
  activityId: number
  activityName: string
  activityColor: string | null
  hours: number
  days: number
  valid: boolean
  halfDay?: HalfDay | null
  comment: string | null
}

export interface CraDayDto {
  id: number
  date: string
  dayType: DayType
  workedHours: number
  hours: number
  comment: string | null
  activities: CraDayActivityDto[]
  unavailable?: boolean
  weekend?: boolean
}

export interface LinkedUnavailabilityDto {
  id: number
  type: UnavailabilityType
  startDate: string
  endDate: string
  status: UnavailabilityStatus
  documentId?: number | null
  documentName?: string | null
  documentComment?: string | null
}

export interface CraDto {
  id: number
  consultantId: number
  consultantName: string | null
  hireDate?: string | null
  managerId: number | null
  month: number
  year: number
  type: string
  status: CraStatus
  totalWorkedDays: number
  totalHours: number
  submittedAt: string | null
  validatedAt: string | null
  comment: string | null
  days: CraDayDto[]
  unavailabilities?: LinkedUnavailabilityDto[]
  leaveDayColor?: string | null
  weekendColor?: string | null
}

export interface DeclareAbsenceRequest {
  type: UnavailabilityType
  startDate: string
  endDate: string
  comment?: string | null
  documentId?: number | null
  documentComment?: string | null
}

export interface CraExchangeDto {
  id: number
  dateTime: string
  sender: string
  receiver: string
  comment: string | null
}

export interface CraHistoryDto {
  id: number
  dateModif: string
  craId: number
  modifierId: number | null
  modifierName: string | null
  comment: string | null
  statusBefore: CraStatus | null
  statusAfter: CraStatus
}

export interface CraDayActivityRequest {
  activityId: number
  hours?: number | null
  days?: number | null
  valid?: boolean | null
  halfDay?: HalfDay | null
  comment?: string | null
}

export interface CraDayRequest {
  date: string
  dayType: DayType
  workedHours?: number | null
  hours?: number | null
  comment?: string | null
  activities?: CraDayActivityRequest[]
}

export interface SaveCraRequest {
  month: number
  year: number
  days: CraDayRequest[]
}

export interface NoteFraisLineDto {
  id: number
  date: string
  category: string
  label: string
  montantHT: number
  montantTTC: number
  enseigne: string | null
  adresse: string | null

  comment: string | null
}

export interface NoteFraisDto {
  id: number
  consultantId: number
  consultantName: string
  socId: number
  managerId?: number | null
  activityId?: number | null
  activityName?: string | null
  month: number
  year: number
  status: NoteFraisStatus
  totalAmount: number
  submittedAt: string | null
  validatedAt: string | null
  paidAt: string | null
  comment: string | null
  infosFacture?: string | null
  documentId?: number | null
  documentName?: string | null
  hasDocument?: boolean
  documentContentType?: string | null
  documentSize?: number | null
  lines: NoteFraisLineDto[]
}

export interface NoteFraisLineRequest {
  date: string
  category: string
  label: string
  montantHT: number
  montantTTC: number
  enseigne?: string | null
  adresse?: string | null

  comment?: string | null
}

export interface CreateNoteFraisRequest {
  consultantId: number
  month: number
  year: number
  lines: NoteFraisLineRequest[]
  infosFacture?: string | null
  documentId?: number | null
  documentName?: string | null
  activityId?: number | null
}

export interface NoteFraisHistoryDto {
  id: number
  dateModif: string
  noteFraisId: number
  modifierId: number | null
  modifierName: string | null
  comment: string | null
  statusBefore: NoteFraisStatus | null
  statusAfter: NoteFraisStatus
  totalBefore: number | null
  totalAfter: number | null
}

export interface HrDocumentDto {
  id: number
  name: string
  category: string
  contentType: string
  size: number
  expiresAt: string | null
  description: string | null
  consultantId: number | null
  socId: number | null
  uploadedBy: string
  visibility: string
  createdAt: string
}

export interface UnavailabilityHalfDayDto {
  date: string
  halfDay: HalfDay
}

export interface UnavailabilityDto {
  id: number
  consultantId: number
  consultantName: string
  socId: number
  type: UnavailabilityType
  startDate: string
  endDate: string
  status: UnavailabilityStatus
  comment: string | null
  rejectedReason: string | null
  submittedAt: string | null
  validatedAt: string | null
  durationDays: number
  firstDay: DayPart
  lastDay: DayPart
  countType: CountType
  documentId?: number | null
  documentName?: string | null
  documentComment?: string | null
  halfDays?: UnavailabilityHalfDayDto[]
}

export interface UnavailabilityRequest {
  consultantId?: number | null
  socId?: number | null
  type: UnavailabilityType
  startDate: string
  endDate: string
  comment?: string | null
  firstDay: DayPart
  lastDay: DayPart
  documentId?: number | null
  documentComment?: string | null
}

export interface UnavailabilityHistoryDto {
  id: number
  dateModifIndispo: string
  unavailabilityId: number
  modifierId: number | null
  modifierName: string | null
  comment: string | null
  nbEventsBefore: number
  nbEventsAfter: number
}

export type DurationUnit = 'DAYS' | 'MONTHS' | 'YEARS'

export type CountType = 'OUVRE' | 'OUVRABLE' | 'CALENDAIRE' | 'MOIS' | 'ANNEE'

export type UnavailabilityTypeStatus = 'ACTIVE' | 'DISABLED' | 'DELETED'

export interface UnavailabilityTypeConfigDto {
  id: number
  socId: number | null
  sortOrder: number
  name: string
  durationValue: number
  durationUnit: DurationUnit
  countType: CountType
  remuneration: boolean | null
  paidLeaveAccrual: boolean
  providedByLaw: boolean
  providedByCollectiveAgreement: boolean
  documentRequired: boolean
  mainCondition: string | null
  status: UnavailabilityTypeStatus
}

export interface UnavailabilityTypeConfigRequest {
  socId?: number | null
  name: string
  durationValue: number | null
  durationUnit: DurationUnit | ''
  countType: CountType | ''
  remuneration: boolean | null
  paidLeaveAccrual: boolean | null
  providedByLaw: boolean | null
  providedByCollectiveAgreement: boolean | null
  documentRequired: boolean | null
  mainCondition: string | null
}

export interface FichePaieDto {
  id: number
  period: string
  grossSalary: number
  netSalary: number
  employerCost: number | null
  taxes: number | null
  issuedAt: string | null
  comment: string | null
  consultant?: { id: number; firstName: string; lastName: string } | null
}

export interface MessageDto {
  id: number
  subject: string
  body: string
  read: boolean
  deleted: boolean
  createdAt: string
  sender?: { id: number; firstName: string; lastName: string; username: string } | null
  recipient?: { id: number; firstName: string; lastName: string; username: string } | null
}

export interface NotificationDto {
  id: number
  title: string
  body: string | null
  type: NotificationType
  read: boolean
  link: string | null
  createdAt: string
}

export interface SupportTicketDto {
  id: number
  title: string
  description: string
  status: TicketStatus
  priority: TicketPriority
  category: string | null
  createdAt: string
  creator?: { id: number; firstName: string; lastName: string; username: string } | null
  assignedTo?: { id: number; firstName: string; lastName: string; username: string } | null
}

export interface SupportExchangeDto {
  id: number
  body: string
  createdAt: string
  author?: { id: number; firstName: string; lastName: string; username: string } | null
}

export type HolidayPaidStatus = 'CHOME_PAYE' | 'CHOME_NON_PAYE'

export interface PublicHolidayDto {
  id: number
  country: string
  date: string
  label: string
  isChomePaye: HolidayPaidStatus
}

export interface SocHolidayDto {
  id: number
  socId: number
  date: string
  label: string
  isChomePaye: HolidayPaidStatus
}

export interface DashboardOverview {
  user: string
  role: Role
  socId: number | null
  unreadMessages: number
  unreadNotifications: number
  totalUsers?: number
  totalSocs?: number
  totalConsultants?: number
  activeSubscriptions?: number
  consultants?: number
  pendingNoteFrais?: number
  pendingNoteFraisAmount?: number
  noteFraisYearTotal?: number
  craYearSubmitted?: number
  craYearValidated?: number
  craYearRejected?: number
  craYearTotal?: number
  craStatus?: CraStatus
  craTotalHours?: number
  craTotalDays?: number
  noteFraisStatus?: NoteFraisStatus
  noteFraisTotal?: number
  noteFraisCount?: number
  billingQuoteCount?: number
  billingPendingQuoteCount?: number
  billingInvoiceCount?: number
  billingUnpaidAmount?: number
  billingOverdueInvoiceCount?: number
  activeCollaborators?: number
  newCollaboratorsThisMonth?: number
  craToRemind?: number
  absentToday?: number
  clientCount?: number
  activeClients?: number
  newClientsThisMonth?: number
  clientsWithActiveMission?: number
  projectCount?: number
  activeProjects?: number
  newProjectsThisMonth?: number
  projectsClientCount?: number
  activeMissions?: number
  upcomingMissions?: number
  missionsMonthlyRevenue?: number
}

export type BillingDocumentType = 'QUOTE' | 'INVOICE'
export type BillingDocumentStatus = 'DRAFT' | 'SENT' | 'VALIDATED' | 'ACCEPTED' | 'REJECTED' | 'PAID' | 'PARTIALLY_PAID' | 'OVERDUE' | 'CREDIT_NOTE' | 'CANCELLED'
export type BillingDiscountType = 'PERCENT' | 'AMOUNT'

export interface BillingLineDto {
  id: number | null
  description: string
  quantity: number
  unitPrice: number
  amount: number
}

export interface BillingDocumentHistoryDto {
  id: number | null
  event: string
  statusBefore: BillingDocumentStatus | null
  statusAfter: BillingDocumentStatus | null
  comment: string | null
  actor: string | null
  createdAt: string
}

export interface BillingLineRequest {
  description: string
  quantity?: number
  unitPrice?: number
  amount?: number
}

export interface BillingDocumentDto {
  id: number
  socId: number | null
  projectId: number | null
  projectName: string | null
  clientId: number | null
  clientName: string | null
  clientAddress: string | null
  clientPhone: string | null
  clientEmail: string | null
  location: string | null
  activityId: number | null
  activityName: string | null
  missionLabel: string | null
  consultantId: number | null
  consultantName: string | null
  parentQuoteId: number | null
  parentQuoteNumber: string | null
  type: BillingDocumentType
  number: string
  title?: string | null
  updatedAt?: string | null
  issueDate: string
  status: BillingDocumentStatus
  vatRate: number
  discount: number
  discountType: BillingDiscountType
  totalHt: number
  totalTtc: number
  paidAmount?: number
  notes: string | null
  sentToClientAt: string | null
  sendCount: number
  validated: boolean
  frozen: boolean
  generatedInvoiceId: number | null
  generatedInvoiceNumber: string | null
  duplicatedFromId: number | null
  duplicatedFromNumber: string | null
  duplicatedToId: number | null
  duplicatedToNumber: string | null
  rejectionComment: string | null
  rejectedAt: string | null
  history: BillingDocumentHistoryDto[]
  lines: BillingLineDto[]
}

export interface PublicBillingDto {
  number: string
  title?: string | null
  type: BillingDocumentType
  status: BillingDocumentStatus
  issueDate: string
  clientName: string | null
  currency: string
  vatRate: number
  discount: number
  discountType: BillingDiscountType
  totalHt: number
  totalTtc: number
  rejectionComment: string | null
  publicTokenExpiresAt: string | null
  validityDays: number
  lines: BillingLineDto[]
}

export interface BillingSendHistoryDto {
  id: number
  recipient: string
  subject: string | null
  sentAt: string
}

export interface CreateBillingDocumentRequest {
  socId?: number | null
  projectId?: number | null
  activityId?: number | null
  consultantId?: number | null
  parentQuoteId?: number | null
  type: BillingDocumentType
  issueDate?: string
  status?: BillingDocumentStatus
  vatRate?: number
  discount?: number
  discountType?: BillingDiscountType
  notes?: string
  lines?: BillingLineRequest[]
  clientId?: number | null
  missionLabel?: string | null
}

export interface UpdateBillingDocumentRequest {
  projectId?: number | null
  activityId?: number | null
  consultantId?: number | null
  status?: BillingDocumentStatus
  vatRate?: number
  discount?: number
  discountType?: BillingDiscountType
  notes?: string
  lines?: BillingLineRequest[]
  clientId?: number | null
  missionLabel?: string | null
}

export interface GeneratableMonthDto {
  period: string
  alreadyGenerated: boolean
}

export type AppearanceScope = 'GLOBAL' | 'SOC' | 'USER'

export interface AppearanceConfigDto {
  scope: AppearanceScope
  scopeId: number
  config: Record<string, string>
  defined: boolean
}

export interface EffectiveAppearanceDto {
  config: Record<string, string>
  sources: Record<string, string>
  userDefined: boolean
  socDefined: boolean
}

export type LeaveType = 'CP' | 'RTT'
export type LeaveAccrualFrequency = 'MONTHLY' | 'QUARTERLY' | 'YEARLY' | 'ONCE'
export type LeaveAcquisitionMode = 'START_OF_PERIOD' | 'END_OF_PERIOD'
export type LeaveReferencePeriod = 'CALENDAR_YEAR' | 'CUSTOM'
export type LeaveExpirationPolicy =
  | 'NONE'
  | 'AFTER_DURATION'
  | 'FIXED_DATE'
  | 'END_OF_REFERENCE_PERIOD'
  | 'MONTH_OF_FOLLOWING_PERIOD'
export type LeaveMovementType = 'ACCRUAL' | 'CONSUMPTION' | 'REGULARIZATION' | 'EXPIRATION' | 'CARRYOVER' | 'ADJUSTMENT' | 'CORRECTION'

export type LeaveConfigActivationAction = 'ACTIVATION' | 'DESACTIVATION'

export interface LeaveConfigActivationDto {
  id: number
  action: LeaveConfigActivationAction
  actionDate: string
  userId: number | null
  userName: string | null
}

export interface LeaveConfigDto {
  id: number
  socId: number | null
  leaveType: LeaveType
  effectiveDate: string
  endDate: string | null
  active: boolean
  accrualAmount: number
  accrualFrequency: LeaveAccrualFrequency
  acquisitionMode: LeaveAcquisitionMode
  referencePeriod: LeaveReferencePeriod
  referenceStartMonth: number | null
  referenceStartDay: number | null
  acquisitionStartMonth: number | null
  acquisitionStartDay: number | null
  acquisitionEndMonth: number | null
  acquisitionEndDay: number | null
  usageStartMonth: number | null
  usageStartDay: number | null
  usageEndMonth: number | null
  usageEndDay: number | null
  expirationPolicy: LeaveExpirationPolicy
  expirationMonths: number | null
  expirationDate: string | null
  expirationMonth: number | null
  carryoverAllowed: boolean
  carryoverMax: number
  carryoverExpirationMonths: number | null
  negativeLimit: number
  negativeAllowed: boolean
  activations: LeaveConfigActivationDto[]
  deletable: boolean
}

export interface LeaveConfigRequest {
  socId?: number | null
  leaveType: LeaveType
  effectiveDate: string
  endDate?: string | null
  active?: boolean
  accrualAmount: number
  accrualFrequency?: LeaveAccrualFrequency
  acquisitionMode?: LeaveAcquisitionMode
  referencePeriod?: LeaveReferencePeriod
  referenceStartMonth?: number | null
  referenceStartDay?: number | null
  expirationPolicy?: LeaveExpirationPolicy
  expirationMonths?: number | null
  expirationDate?: string | null
  expirationMonth?: number | null
  carryoverAllowed?: boolean
  carryoverMax?: number
  carryoverExpirationMonths?: number | null
  negativeLimit?: number
  negativeAllowed?: boolean
}

export interface LeaveEligibilityDto {
  id: number
  consultantId: number
  consultantName: string
  leaveType: LeaveType
  eligible: boolean
  startDate: string | null
}

export interface LeaveEligibilityRequest {
  consultantId: number
  leaveType: LeaveType
  eligible: boolean
  startDate?: string | null
}

export interface LeaveLotDto {
  id: number
  leaveType: LeaveType
  periodKey: string
  quantity: number
  remaining: number
  creditDate: string
  acquisitionStart: string | null
  acquisitionEnd: string | null
  usageStart: string | null
  usageEnd: string | null
  expirationDate: string | null
}

export interface LeaveMovementDto {
  id: number
  leaveType: LeaveType
  movementType: LeaveMovementType
  quantity: number
  balanceBefore: number
  balanceAfter: number
  movementDate: string
  lotId: number | null
  expirationDate: string | null
  origin: string
  actorId?: number | null
  actorName?: string | null
  reason: string | null
  unavailabilityId: number | null
  operationKey: string | null
  parentMovementId: number | null
  configId: number | null
  configEffectiveDate: string | null
}

export interface LeaveBalanceDto {
  leaveType: LeaveType
  balance: number
  accrued: number
  consumed: number
  expired: number
  adjustments: number
  lots: LeaveLotDto[]
}

export interface LeaveBalanceResponse {
  consultantId: number
  consultantName: string
  referenceDate: string
  balances: LeaveBalanceDto[]
  employee?: boolean
}

export interface AdjustmentRequest {
  consultantId: number
  leaveType: LeaveType
  quantity: number
  reason?: string
}

export type NotificationContext = 'CRA' | 'INVOICE' | 'ORDER' | 'DOCUMENT' | 'VALIDATION' | 'OTHER'
export type NotificationChannel = 'IN_APP' | 'EMAIL'
export type NotificationScheduleType = 'ONCE' | 'RECURRING'
export type NotificationRecurrence = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY'
export type NotificationConfigStatus = 'ACTIVE' | 'DISABLED'
export type NotificationRecipientAudience = 'ALL' | 'RESPONSIBLE_SOC' | 'MANAGERS' | 'CONSULTANTS'
export type NotificationTriggerType = 'SCHEDULED' | 'BUSINESS'
export type NotificationExecutionStatus = 'SUCCESS' | 'PARTIAL' | 'FAILED'
export type NotificationDeliveryStatus = 'SENT' | 'FAILED'

export interface NotificationConfigDto {
  id: number
  socId: number | null
  name: string
  createdBy: string | null
  subject: string
  contextType: NotificationContext
  message: string
  channelInApp: boolean
  channelEmail: boolean
  scheduleType: NotificationScheduleType
  executionAt: string | null
  recurrence: NotificationRecurrence
  recurrenceEndDate: string | null
  status: NotificationConfigStatus
  referenceType: string | null
  referenceId: string | null
  recipientAudience: NotificationRecipientAudience | null
  recipientIncludeNonEmployees: boolean
  recipientIncludeSelf: boolean
  recipientCompanyIds: number[]
  recipientCompanyNames: string[]
  recipientIds: number[]
  recipientNames: string[]
  nextRunAt: string | null
  lastRunAt: string | null
  createdAt: string
  updatedAt: string
}

export interface NotificationConfigRequest {
  id?: number | null
  socId?: number | null
  name: string
  subject: string
  contextType: NotificationContext
  message: string
  channelInApp: boolean
  channelEmail: boolean
  scheduleType: NotificationScheduleType
  executionAt: string | null
  recurrence: NotificationRecurrence
  recurrenceEndDate: string | null
  status: NotificationConfigStatus
  referenceType?: string | null
  referenceId?: string | null
  recipientAudience: NotificationRecipientAudience | null
  recipientIncludeNonEmployees: boolean
  recipientIncludeSelf: boolean
  recipientCompanyIds: number[]
  recipientIds: number[]
}

export interface NotificationDeliveryDto {
  id: number
  recipientId: number | null
  recipientName: string | null
  recipientEmail: string | null
  channel: NotificationChannel
  status: NotificationDeliveryStatus
  errorMessage: string | null
  sentAt: string | null
}

export interface NotificationConfigHistoryDto {
  id: number
  configId: number | null
  socId: number | null
  configName: string
  action: string
  actorId: number | null
  actorUsername: string | null
  ownerUsername: string | null
  administrative: boolean
  details: string | null
  createdAt: string
}

export interface NotificationExecutionDto {
  id: number
  configId: number | null
  socId: number | null
  contextType: NotificationContext
  triggerType: NotificationTriggerType
  status: NotificationExecutionStatus
  title: string
  message: string
  referenceType: string | null
  referenceId: string | null
  scheduledFor: string | null
  startedAt: string
  finishedAt: string | null
  totalRecipients: number
  successCount: number
  failureCount: number
  deliveries: NotificationDeliveryDto[]
}

export type ProspectKind = 'PERSON' | 'COMPANY'
export type ProspectStatus = 'ACTIVE' | 'ARCHIVED'
export type ProspectTarget = 'CLIENT' | 'SUPPLIER'

export interface ProspectNoteDto {
  id: number
  noteDate: string
  content: string
  color: string | null
  eventType: string | null
  author: string | null
  createdAt: string
}

export interface ProspectDto {
  id: number
  name: string
  kind: ProspectKind
  contactName: string | null
  contactEmail: string | null
  contactPhone: string | null
  address: string | null
  notesText: string | null
  companyId: number | null
  street: string | null
  postalCode: string | null
  city: string | null
  country: string | null
  soc?: { id: number; name: string } | null
  socParent?: { id: number; name: string } | null
  status: ProspectStatus
  convertedTo: ProspectTarget | null
  convertedAt: string | null
  clientId: number | null
  supplierId: number | null
  lastNoteDate: string | null
  notes: ProspectNoteDto[]
}

export interface ProspectRequest {
  name: string
  kind: ProspectKind
  contactName?: string | null
  notesText?: string | null
  companyId?: number | null
  contactEmail?: string | null
  contactPhone?: string | null
  address?: string | null
  street?: string | null
  postalCode?: string | null
  city?: string | null
  country?: string | null
  socId?: number | null
  socParentId?: number | null
  status?: ProspectStatus | null
}

export interface ProspectNoteRequest {
  noteDate: string | null
  content: string
}
