export type StorekeeperSectionId =
  | 'overview'
  | 'stock_management'
  | 'goods_receiving'
  | 'stock_issues'
  | 'stock_transfers'
  | 'stock_adjustments'
  | 'requisitions'
  | 'reservations'
  | 'suppliers_procurement'
  | 'reports_analytics';

export type StorekeeperSubViewId =
  // Overview
  | 'executive_overview'
  // Stock Management
  | 'product_catalogue'
  | 'stock_levels'
  | 'categories'
  | 'units_of_measure'
  | 'warehouse_locations'
  // Goods Receiving
  | 'expected_deliveries'
  | 'po_receiving'
  | 'goods_received_notes'
  | 'receiving_history'
  | 'receiving_discrepancies'
  // Stock Issues
  | 'issue_stock'
  | 'work_order_issues'
  | 'technician_issues'
  | 'issue_history'
  // Stock Transfers
  | 'new_transfer'
  | 'pending_transfers'
  | 'transfer_tracking'
  | 'transfer_history'
  // Stock Adjustments
  | 'new_adjustment'
  | 'pending_approvals'
  | 'adjustment_history'
  // Requisitions
  | 'requisition_inbox'
  | 'pending_requests'
  | 'approved_requests'
  | 'fulfilled_requests'
  | 'rejected_requests'
  // Reservations
  | 'reserved_stock'
  | 'work_order_reservations'
  | 'reservation_history'
  // Suppliers & Procurement
  | 'purchase_orders'
  | 'procurement_expected_deliveries'
  | 'supplier_directory'
  // Reports & Analytics
  | 'report_valuation'
  | 'report_movement'
  | 'report_consumption'
  | 'report_ageing'
  | 'report_reorder'
  | 'report_reconciliation';

export type ReportingPeriod = '7d' | '30d' | '90d' | 'ytd';

export type StockHealthStatus = 'Healthy' | 'Low Stock' | 'Critical' | 'Out of Stock';

export interface WarehouseLocation {
  id: string;
  code: string;
  name: string;
  branchName: string;
  type: 'Central Store' | 'Regional Warehouse' | 'Workshop Store' | 'Site Store';
  zoneCount: number;
  binCount: number;
  managerName: string;
  contactPhone: string;
  utilizationPct: number;
  status: 'Active' | 'Cycle Count' | 'Maintenance';
}

export interface ProductCategory {
  id: string;
  code: string;
  name: string;
  description: string;
  defaultReorderCoverDays: number;
  criticality: 'Critical' | 'Standard' | 'Consumable';
}

export interface UnitOfMeasure {
  id: string;
  code: string;
  name: string;
  symbol: string;
  measureType: 'Count' | 'Volume' | 'Length' | 'Weight' | 'Pack';
  baseUnit: string;
  conversionFactor: number;
}

export interface InventoryItem {
  id: string;
  sku: string;
  partNumber: string;
  name: string;
  description: string;
  categoryId: string;
  categoryName: string;
  uomCode: string;
  warehouseId: string;
  warehouseName: string;
  binLocation: string;
  onHand: number;
  reserved: number;
  minLevel: number;
  reorderPoint: number;
  maxLevel: number;
  unitCostWac: number;
  batchTracked: boolean;
  serialTracked: boolean;
  batchNumber?: string;
  expiryDate?: string;
  supplierId: string;
  supplierName: string;
  leadTimeDays: number;
  monthlyConsumption: number;
  velocity: 'Fast' | 'Medium' | 'Slow' | 'Non-Moving';
  lastMovementDate: string;
  ageingDays: number;
}

export interface PurchaseOrderLine {
  id: string;
  itemId: string;
  sku: string;
  itemName: string;
  uomCode: string;
  orderedQty: number;
  receivedQty: number;
  unitPrice: number;
}

export interface PurchaseOrder {
  id: string;
  poNumber: string;
  supplierId: string;
  supplierName: string;
  warehouseId: string;
  warehouseName: string;
  orderDate: string;
  expectedDate: string;
  status: 'Approved' | 'Partially Received' | 'Fully Received' | 'Delayed';
  approvedBy: string;
  notes: string;
  lines: PurchaseOrderLine[];
}

export interface GRNLine {
  poLineId: string;
  itemId: string;
  sku: string;
  itemName: string;
  uomCode: string;
  orderedQty: number;
  previouslyReceivedQty: number;
  receivedNowQty: number;
  damagedQty: number;
  batchNumber?: string;
  expiryDate?: string;
  unitCost: number;
}

export interface GoodsReceivedNote {
  id: string;
  grnNumber: string;
  poId: string;
  poNumber: string;
  supplierName: string;
  warehouseId: string;
  warehouseName: string;
  deliveryReference: string;
  receivedBy: string;
  receivedAt: string;
  status: 'Draft' | 'Approved' | 'Discrepancy Flagged';
  hasDiscrepancy: boolean;
  notes: string;
  lines: GRNLine[];
}

export interface StockIssue {
  id: string;
  issueNumber: string;
  issueType: 'Work Order' | 'Technician' | 'Department' | 'Branch';
  workOrderRef?: string;
  requisitionRef?: string;
  itemId: string;
  sku: string;
  itemName: string;
  uomCode: string;
  warehouseId: string;
  warehouseName: string;
  binLocation: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
  recipientName: string;
  departmentName: string;
  issuedBy: string;
  issuedAt: string;
  notes: string;
}

export type TransferStatus =
  | 'Draft'
  | 'Submitted'
  | 'Pending Approval'
  | 'Approved'
  | 'Dispatched'
  | 'Received'
  | 'Completed'
  | 'Rejected'
  | 'Cancelled';

export interface TransferLine {
  itemId: string;
  sku: string;
  itemName: string;
  uomCode: string;
  quantity: number;
  unitCost: number;
}

export interface TransferTimelineStep {
  status: TransferStatus;
  actor: string;
  timestamp: string;
  note: string;
}

export interface StockTransfer {
  id: string;
  transferNumber: string;
  sourceWarehouseId: string;
  sourceWarehouseName: string;
  destWarehouseId: string;
  destWarehouseName: string;
  reason: string;
  requestedBy: string;
  createdAt: string;
  expectedArrival: string;
  status: TransferStatus;
  rejectionReason?: string;
  lines: TransferLine[];
  timeline: TransferTimelineStep[];
}

export type AdjustmentReason =
  | 'Damaged'
  | 'Lost'
  | 'Expired'
  | 'Physical count correction'
  | 'Data correction'
  | 'Other';

export interface StockAdjustment {
  id: string;
  adjustmentNumber: string;
  warehouseId: string;
  warehouseName: string;
  itemId: string;
  sku: string;
  itemName: string;
  uomCode: string;
  reason: AdjustmentReason;
  systemQty: number;
  physicalQty: number;
  varianceQty: number;
  unitCost: number;
  valueImpact: number;
  notes: string;
  attachments: string[];
  requestedBy: string;
  requestedAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  rejectionReason?: string;
  status: 'Pending Approval' | 'Approved' | 'Rejected';
}

export interface RequisitionLine {
  id: string;
  itemId: string;
  sku: string;
  itemName: string;
  uomCode: string;
  requestedQty: number;
  fulfilledQty: number;
}

export interface Requisition {
  id: string;
  reqNumber: string;
  sourceType: 'Work Order' | 'Technician' | 'Department' | 'Branch';
  workOrderRef?: string;
  requestedBy: string;
  departmentName: string;
  warehouseId: string;
  warehouseName: string;
  requestedAt: string;
  neededBy: string;
  priority: 'Urgent' | 'High' | 'Normal' | 'Low';
  approvalStatus: 'Pending Management Approval' | 'Management Approved' | 'Rejected';
  status: 'Pending' | 'Under Review' | 'Approved' | 'Partially Fulfilled' | 'Fulfilled' | 'Rejected';
  rejectionReason?: string;
  notes: string;
  lines: RequisitionLine[];
}

export interface StockReservation {
  id: string;
  reservationNumber: string;
  workOrderRef: string;
  requisitionRef?: string;
  itemId: string;
  sku: string;
  itemName: string;
  uomCode: string;
  warehouseId: string;
  warehouseName: string;
  reservedQty: number;
  reservedBy: string;
  reservedFor: string;
  reservedAt: string;
  expiresAt: string;
  status: 'Active' | 'Released' | 'Consumed';
}

export interface Supplier {
  id: string;
  code: string;
  name: string;
  category: string;
  contactPerson: string;
  email: string;
  phone: string;
  city: string;
  address: string;
  leadTimeDays: number;
  onTimeDeliveryPct: number;
  qualityRating: number;
  paymentTerms: string;
  ytdSpendGhs: number;
  status: 'Preferred' | 'Active' | 'Under Review';
}

export interface StorekeeperActivity {
  id: string;
  type: 'RECEIPT' | 'ISSUE' | 'TRANSFER' | 'ADJUSTMENT' | 'REQUISITION' | 'RESERVATION' | 'CATALOGUE';
  reference: string;
  summary: string;
  actor: string;
  warehouseName: string;
  timestamp: string;
}

export interface StorekeeperNotification {
  id: string;
  title: string;
  description: string;
  severity: 'critical' | 'warning' | 'info';
  timestamp: string;
  read: boolean;
  targetSection: StorekeeperSectionId;
  targetSubView: StorekeeperSubViewId;
}

export interface StorekeeperToast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message: string;
}

export interface MonthlySeriesPoint {
  month: string;
  valuationGhs: number;
  receiptsValueGhs: number;
  issuesValueGhs: number;
  receiptsUnits: number;
  issuesUnits: number;
}
