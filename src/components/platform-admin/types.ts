export type PlatformWorkspaceId =
  | 'overview'
  | 'executive-insights'
  | 'tenants'
  | 'onboarding'
  | 'tenant-ops'
  | 'subscriptions'
  | 'billing'
  | 'platform-users'
  | 'roles-permissions'
  | 'system-health'
  | 'security'
  | 'support'
  | 'audit'
  | 'configuration';

export type TenantAccountStatus =
  | 'Active'
  | 'Trial'
  | 'Pending Onboarding'
  | 'Suspended'
  | 'Expired'
  | 'Cancelled';

export type SubscriptionPlanCode =
  | 'FREE_TRIAL'
  | 'STARTER'
  | 'PROFESSIONAL'
  | 'BUSINESS'
  | 'ENTERPRISE';

export type BillingCycle = 'Monthly' | 'Annual';

export type TenantIndustry =
  | 'Hospital & Healthcare'
  | 'Hospitality & Hotels'
  | 'Manufacturing'
  | 'University & Education'
  | 'Commercial Property'
  | 'Facilities Management'
  | 'Shopping Centre & Retail'
  | 'Government & Public Sector';

export interface TenantRecord {
  id: string;
  tenantCode: string;
  name: string;
  tradingName: string;
  registrationNumber: string;
  industry: TenantIndustry;
  country: string;
  region: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
  primaryAdminName: string;
  primaryAdminEmail: string;
  planCode: SubscriptionPlanCode;
  planName: string;
  billingCycle: BillingCycle;
  status: TenantAccountStatus;
  billingStatus: 'Current' | 'Past Due' | 'Trial' | 'Suspended' | 'Cancelled';
  registeredDate: string;
  subscriptionStartDate: string;
  renewalDate: string;
  monthlyValueGhs: number;
  usersCount: number;
  activeUsersCount: number;
  userLimit: number;
  branchesCount: number;
  branchLimit: number;
  departmentsCount: number;
  assetsCount: number;
  workOrdersCount: number;
  storageUsedGb: number;
  storageLimitGb: number;
  apiCalls24h: number;
  apiLimit24h: number;
  uptimePct: number;
  lastAdminActivity: string;
  loginCount30d: number;
  configStatus: 'Verified' | 'Attention Required' | 'Provisioning';
  provisioningMethod: 'Dedicated Schema' | 'Isolated Database';
  recentActivities: Array<{
    id: string;
    timestamp: string;
    summary: string;
    actor: string;
  }>;
  subscriptionHistory: Array<{
    id: string;
    date: string;
    event: string;
    plan: string;
    amountGhs: number;
  }>;
  usageHistory: Array<{
    month: string;
    activeUsers: number;
    storageGb: number;
    apiCallsK: number;
  }>;
}

export type OnboardingStage =
  | 'Registration Received'
  | 'Verification Pending'
  | 'Documents Under Review'
  | 'Approved'
  | 'Provisioning'
  | 'Active'
  | 'Rejected';

export interface OnboardingApplication {
  id: string;
  referenceCode: string;
  companyName: string;
  tradingName: string;
  registrationNumber: string;
  tinNumber: string;
  industry: TenantIndustry;
  country: string;
  region: string;
  address: string;
  contactEmail: string;
  contactPhone: string;
  primaryAdminName: string;
  primaryAdminEmail: string;
  primaryAdminPhone: string;
  requestedPlan: SubscriptionPlanCode;
  billingCycle: BillingCycle;
  estimatedUsers: number;
  estimatedBranches: number;
  stage: OnboardingStage;
  submittedAt: string;
  assignedReviewer: string;
  rejectionReason?: string;
  infoRequestNote?: string;
  documents: Array<{
    id: string;
    name: string;
    type: string;
    verified: boolean;
    uploadedAt: string;
  }>;
  checklist: {
    businessRegistrationVerified: boolean;
    taxIdValidated: boolean;
    adminIdentityConfirmed: boolean;
    domainSlugReserved: boolean;
    complianceScreeningPassed: boolean;
  };
  reviewHistory: Array<{
    id: string;
    timestamp: string;
    actor: string;
    action: string;
    note: string;
  }>;
}

export interface SubscriptionPlan {
  code: SubscriptionPlanCode;
  name: string;
  tagline: string;
  monthlyPriceGhs: number;
  annualPriceGhs: number;
  userAllowance: number;
  branchAllowance: number;
  storageAllowanceGb: number;
  apiQuotaDaily: number;
  supportLevel: string;
  isActive: boolean;
  activeSubscribers: number;
  entitlements: string[];
}

export interface SubscriptionLifecycleItem {
  id: string;
  tenantId: string;
  tenantName: string;
  planCode: SubscriptionPlanCode;
  planName: string;
  billingCycle: BillingCycle;
  status: 'Active' | 'Trial' | 'Pending Renewal' | 'Expired' | 'Cancelled' | 'Pending Upgrade' | 'Pending Downgrade';
  targetPlanName?: string;
  startDate: string;
  renewalDate: string;
  mrrGhs: number;
  autoRenew: boolean;
}

export type InvoiceStatus = 'Paid' | 'Pending' | 'Overdue' | 'Failed' | 'Refunded';
export type PaymentMethodType = 'Mobile Money (MTN / Telecel)' | 'Bank Transfer (GHIPSS / ACH)' | 'Card Payment (Visa / Mastercard)';

export interface PlatformInvoice {
  id: string;
  invoiceNumber: string;
  tenantId: string;
  tenantName: string;
  planName: string;
  issueDate: string;
  dueDate: string;
  amountGhs: number;
  currency: 'GHS' | 'USD';
  status: InvoiceStatus;
  billingPeriod: string;
  notes?: string;
}

export interface PaymentTransaction {
  id: string;
  reference: string;
  invoiceNumber: string;
  tenantId: string;
  tenantName: string;
  amountGhs: number;
  currency: 'GHS' | 'USD';
  method: PaymentMethodType;
  transactionDate: string;
  status: 'Settled' | 'Pending Settlement' | 'Failed' | 'Refunded';
  recordType: 'Sample Recorded Ledger' | 'Simulated Demo Entry';
}

export type PlatformRoleCode =
  | 'PLATFORM_SUPER_ADMIN'
  | 'PLATFORM_OPERATIONS_ADMIN'
  | 'PLATFORM_SUPPORT_ADMIN'
  | 'PLATFORM_FINANCE_ADMIN'
  | 'PLATFORM_SECURITY_ADMIN'
  | 'PLATFORM_AUDITOR';

export interface PlatformAdminUser {
  id: string;
  name: string;
  email: string;
  roleCode: PlatformRoleCode;
  roleName: string;
  status: 'Active' | 'Suspended' | 'Pending Invite';
  mfaStatus: 'Hardware Key + TOTP' | 'TOTP Enabled' | 'Enrollment Pending';
  lastLogin: string;
  createdDate: string;
  department: string;
  loginHistory: Array<{
    id: string;
    timestamp: string;
    ip: string;
    location: string;
    outcome: 'Success' | 'Blocked';
  }>;
  recentActions: Array<{
    id: string;
    timestamp: string;
    action: string;
    target: string;
  }>;
}

export type PermissionAction = 'View' | 'Create' | 'Update' | 'Approve' | 'Suspend' | 'Configure';

export type PermissionCategory =
  | 'Tenant management'
  | 'Tenant provisioning'
  | 'Subscription management'
  | 'Billing administration'
  | 'Platform user administration'
  | 'System monitoring'
  | 'Security management'
  | 'Support management'
  | 'Audit access'
  | 'Global configuration';

export interface PlatformRoleDefinition {
  code: PlatformRoleCode;
  name: string;
  description: string;
  isProtected: boolean;
  assignedCount: number;
  permissions: Record<PermissionCategory, PermissionAction[]>;
}

export type ServiceHealthState = 'Operational' | 'Degraded' | 'Critical' | 'Maintenance';

export interface PlatformServiceStatus {
  id: string;
  name: string;
  region: string;
  status: ServiceHealthState;
  uptimePct: number;
  latencyMs: number;
  errorRatePct: number;
  lastChecked: string;
  version: string;
}

export interface BackgroundJobFailure {
  id: string;
  jobName: string;
  queue: string;
  tenantCode: string;
  failedAt: string;
  attempts: number;
  errorSummary: string;
  status: 'Failed' | 'Retrying' | 'Resolved';
}

export type SecuritySeverity = 'Low' | 'Medium' | 'High' | 'Critical';
export type SecurityEventStatus = 'Open' | 'Investigating' | 'Escalated' | 'Resolved';

export interface SecurityEvent {
  id: string;
  reference: string;
  eventType: string;
  category:
    | 'Repeated Login Failures'
    | 'Unusual Admin Activity'
    | 'Privilege Escalation Attempt'
    | 'Suspicious Access Pattern'
    | 'Abnormal Tenant Access';
  severity: SecuritySeverity;
  actor: string;
  timestamp: string;
  ipAddress: string;
  affectedAccount: string;
  tenantName?: string;
  status: SecurityEventStatus;
  assignedTo: string;
  summary: string;
  notes: Array<{
    id: string;
    timestamp: string;
    author: string;
    text: string;
  }>;
}

export type SupportCategory =
  | 'Account access'
  | 'Billing'
  | 'Technical issues'
  | 'Tenant configuration'
  | 'Data issues'
  | 'Feature requests'
  | 'Security concerns';

export type SupportPriority = 'Low' | 'Medium' | 'High' | 'Critical';
export type SupportTicketStatus = 'Open' | 'Awaiting Response' | 'Escalated' | 'Resolved';

export interface SupportMessage {
  id: string;
  timestamp: string;
  author: string;
  authorRole: string;
  visibility: 'customer' | 'internal';
  body: string;
}

export interface SupportTicket {
  id: string;
  ticketCode: string;
  tenantId: string;
  tenantName: string;
  requesterName: string;
  requesterEmail: string;
  subject: string;
  category: SupportCategory;
  priority: SupportPriority;
  assignedAdmin: string;
  createdDate: string;
  lastResponse: string;
  status: SupportTicketStatus;
  slaTargetHours: number;
  attachments: string[];
  messages: SupportMessage[];
  resolutionNotes?: string;
}

export type AuditActionCategory =
  | 'Tenant Provisioning'
  | 'Tenant Lifecycle'
  | 'Subscription & Billing'
  | 'Role & Access'
  | 'Security Action'
  | 'Configuration'
  | 'Support Governance';

export interface AuditLogRecord {
  id: string;
  referenceId: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  category: AuditActionCategory;
  resource: string;
  tenantAffected: string;
  ipAddress: string;
  outcome: 'Success' | 'Denied' | 'Failed';
  severity: 'Info' | 'Warning' | 'High';
  checksum: string;
  previousChecksum: string;
  details: Record<string, string | number | boolean>;
}

export interface GlobalPlatformConfig {
  identity: {
    platformName: string;
    supportEmail: string;
    defaultLanguage: string;
    defaultTimezone: string;
    accentColor: string;
  };
  regional: {
    defaultCountry: string;
    defaultCurrency: 'GHS' | 'USD';
    supportedCurrencies: string[];
    dateFormat: string;
    timeFormat: '24h' | '12h';
  };
  notifications: {
    emailEnabled: boolean;
    emailProviderLabel: string;
    smsEnabled: boolean;
    smsProviderLabel: string;
    inAppEnabled: boolean;
    digestFrequency: 'Immediate' | 'Hourly' | 'Daily';
  };
  policies: {
    minPasswordLength: number;
    requireSpecialChars: boolean;
    mandatoryPlatformMfa: boolean;
    mandatoryTenantAdminMfa: boolean;
    sessionTimeoutMinutes: number;
    maxFailedLogins: number;
    maxUploadSizeMb: number;
    ipAllowlistEnabled: boolean;
  };
  features: {
    maintenanceMode: boolean;
    maintenanceBannerText: string;
    selfServiceOnboarding: boolean;
    contractorModeAvailable: boolean;
    mobileMoneyGatewayPreview: boolean;
    automatedSlaEscalation: boolean;
  };
  governance: {
    tenantDataRetentionDays: number;
    auditLogRetentionYears: number;
    requireDualApprovalForExport: boolean;
    ghanaAct843ComplianceMode: boolean;
    anonymizeDeletedAdminAfterDays: number;
  };
}

export interface PlatformNotification {
  id: string;
  title: string;
  description: string;
  severity: 'critical' | 'warning' | 'info';
  timestamp: string;
  read: boolean;
  targetWorkspace: PlatformWorkspaceId;
  targetEntityId?: string;
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  description?: string;
}
