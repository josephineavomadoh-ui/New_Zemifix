/**
 * ZemiFix CMMS — Maintenance Planner & Dispatch Domain Types.
 * Production type contracts for the Planner Command Center redesign.
 */

export type WorkbenchId =
  | 'overview'
  | 'dispatch'
  | 'calendar'
  | 'technicians'
  | 'pm'
  | 'requests';

export type PriorityLevel = 'EMERGENCY' | 'HIGH' | 'MEDIUM' | 'LOW';

export type WorkOrderStatus =
  | 'OPEN'
  | 'APPROVED'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'ON_HOLD'
  | 'COMPLETED';

export type MaintenanceType = 'CORRECTIVE' | 'PREVENTIVE';

export type PartsStatus = 'IN_STOCK' | 'RESERVED' | 'LOW_STOCK' | 'NOT_REQUIRED';

export type CalendarViewMode = 'day' | 'week' | 'month';

export type TechnicianAvailability =
  | 'AVAILABLE'
  | 'MODERATE'
  | 'NEAR_CAPACITY'
  | 'OVERLOADED'
  | 'OFF_SHIFT';

export type PmComplianceStatus = 'ON_TRACK' | 'DUE_SOON' | 'OVERDUE';

export type RequestReviewStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'CONVERTED'
  | 'DEFERRED';

export interface BranchOption {
  id: string;
  name: string;
  code: string;
  region: string;
}

export interface WorkOrderItem {
  id: string;
  number: string;
  title: string;
  description: string;
  priority: PriorityLevel;
  status: WorkOrderStatus;
  type: MaintenanceType;
  assetName: string;
  assetTag: string;
  location: string;
  branchId: string;
  branchName: string;
  requiredDate: string; // YYYY-MM-DD
  scheduledDate: string | null; // YYYY-MM-DD
  startHour: number | null; // e.g. 9 for 09:00
  durationHours: number;
  assignedTechId: string | null;
  partsStatus: PartsStatus;
  partsSummary: string;
  estimatedCostGhs: number;
  pmPlanCode?: string;
  sourceRequestRef?: string;
  notes?: string;
  // Contractor Mode & SLA extensions
  customerId?: string;
  customerName?: string;
  customerCode?: string;
  siteId?: string;
  siteName?: string;
  contractId?: string;
  contractNumber?: string;
  slaPolicyId?: string;
  slaPolicyName?: string;
  slaResponseTargetMinutes?: number;
  slaResolutionTargetMinutes?: number;
}

export interface TechnicianProfile {
  id: string;
  name: string;
  initials: string;
  email: string;
  trade: string;
  branchId: string;
  branchName: string;
  shiftWindow: string;
  shiftCapacityHours: number;
  weeklyCapacityHours: number;
  weeklyBookedHours: number;
  onShift: boolean;
  certifications: string[];
  phone: string;
}

export interface PreventivePlan {
  id: string;
  code: string;
  title: string;
  assetName: string;
  assetTag: string;
  branchId: string;
  branchName: string;
  frequency: 'Weekly' | 'Bi-Weekly' | 'Monthly' | 'Quarterly' | 'Semi-Annual' | string;
  lastServicedDate: string;
  nextServicingDate: string;
  assignedTechId: string;
  complianceStatus: PmComplianceStatus;
  complianceRate: number;
  estimatedHours: number;
  checklist: string[];
}

export interface MaintenanceRequestItem {
  id: string;
  reference: string;
  description: string;
  location: string;
  assetName: string;
  assetTag: string;
  branchId: string;
  branchName: string;
  priority: PriorityLevel;
  submittedAt: string; // ISO string
  submittedBy: string;
  source: 'QR Scan' | 'Staff Portal' | 'Facility Desk' | string;
  reviewStatus: RequestReviewStatus;
  convertedWoNumber?: string;
  triageNotes?: string;
}

export interface ScheduleConflict {
  id: string;
  technicianId: string;
  technicianName: string;
  date: string;
  woA: WorkOrderItem;
  woB: WorkOrderItem;
  overlapWindow: string;
}

export interface PlannerOperatingModeMeta {
  facility: boolean;
  contractor: boolean;
  activeMode: 'facility' | 'contractor' | 'combined';
}

export interface PlannerApiPayload {
  backlog: number;
  unassigned: number;
  overdue: number;
  dueSoon: number;
  scheduledToday: number;
  pendingRequests: number;
  upcomingPmCount: number;
  unassignedWorkOrders: any[];
  techniciansWorkload: any[];
  maintenanceRequests: any[];
  maintenancePlans: any[];
  priorityDistribution: Record<string, number>;
  operatingMode?: PlannerOperatingModeMeta;
}
