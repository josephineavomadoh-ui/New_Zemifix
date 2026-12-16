'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  initialActivities,
  initialAdjustments,
  initialCategories,
  initialGrns,
  initialInventoryItems,
  initialNotifications,
  initialPurchaseOrders,
  initialRequisitions,
  initialReservations,
  initialStockIssues,
  initialSuppliers,
  initialTransfers,
  initialUoms,
  initialWarehouses,
  monthlyAnalyticsSeries,
} from './mockData';
import type {
  AdjustmentReason,
  GoodsReceivedNote,
  GRNLine,
  InventoryItem,
  MonthlySeriesPoint,
  ProductCategory,
  PurchaseOrder,
  ReportingPeriod,
  Requisition,
  StockAdjustment,
  StockIssue,
  StockReservation,
  StockTransfer,
  StorekeeperActivity,
  StorekeeperNotification,
  StorekeeperSectionId,
  StorekeeperSubViewId,
  StorekeeperToast,
  Supplier,
  TransferStatus,
  UnitOfMeasure,
  WarehouseLocation,
} from './types';
import { computeAvailableQty, computeItemStatus, generateDocNumber, generateId, isApproachingExpiry } from './utils';
import {
  adaptPrismaPartsToInventoryItems,
  adaptPrismaReceiptsToGrns,
  adaptPrismaStoresToWarehouseLocations,
  adaptPrismaTransactionsToIssues,
} from './adapters/storekeeperAdapter';

export type PrintDocumentPayload =
  | { kind: 'grn'; grn: GoodsReceivedNote }
  | { kind: 'issue'; issue: StockIssue };

export interface SubmitGrnInput {
  poId: string;
  deliveryReference: string;
  notes: string;
  mode: 'draft' | 'submit';
  lines: Array<{
    poLineId: string;
    receivedNowQty: number;
    damagedQty: number;
    batchNumber?: string;
    expiryDate?: string;
  }>;
}

export interface IssueStockInput {
  issueType: 'Work Order' | 'Technician' | 'Department' | 'Branch';
  workOrderRef?: string;
  requisitionId?: string;
  itemId: string;
  warehouseId: string;
  quantity: number;
  recipientName: string;
  departmentName: string;
  notes: string;
  consumeReservationId?: string;
}

export interface CreateTransferInput {
  sourceWarehouseId: string;
  destWarehouseId: string;
  reason: string;
  expectedArrival: string;
  submitImmediately: boolean;
  lines: Array<{ itemId: string; quantity: number }>;
}

export interface CreateAdjustmentInput {
  warehouseId: string;
  itemId: string;
  reason: AdjustmentReason;
  physicalQty: number;
  notes: string;
  attachments: string[];
}

export interface CreateReservationInput {
  itemId: string;
  workOrderRef: string;
  requisitionRef?: string;
  reservedQty: number;
  reservedFor: string;
  expiresAt: string;
}

interface StorekeeperContextValue {
  // Navigation & Global Filters
  activeSection: StorekeeperSectionId;
  activeSubView: StorekeeperSubViewId;
  navigateTo: (section: StorekeeperSectionId, subView?: StorekeeperSubViewId) => void;
  selectedWarehouseId: string;
  setSelectedWarehouseId: (id: string) => void;
  reportingPeriod: ReportingPeriod;
  setReportingPeriod: (period: ReportingPeriod) => void;
  globalSearch: string;
  setGlobalSearch: (q: string) => void;
  stockLevelStatusFilter: string;
  setStockLevelStatusFilter: (status: string) => void;

  // Core Data
  warehouses: WarehouseLocation[];
  categories: ProductCategory[];
  uoms: UnitOfMeasure[];
  items: InventoryItem[];
  filteredItems: InventoryItem[];
  purchaseOrders: PurchaseOrder[];
  grns: GoodsReceivedNote[];
  stockIssues: StockIssue[];
  transfers: StockTransfer[];
  adjustments: StockAdjustment[];
  requisitions: Requisition[];
  reservations: StockReservation[];
  suppliers: Supplier[];
  activities: StorekeeperActivity[];
  notifications: StorekeeperNotification[];
  monthlySeries: MonthlySeriesPoint[];
  toasts: StorekeeperToast[];

  // Cross-module drawers & modals
  drawerItemId: string | null;
  openItemDrawer: (itemId: string) => void;
  closeItemDrawer: () => void;
  itemFormState: { open: boolean; editItem: InventoryItem | null };
  openCreateItemModal: () => void;
  openEditItemModal: (item: InventoryItem) => void;
  closeItemFormModal: () => void;
  printDocument: PrintDocumentPayload | null;
  openPrintDocument: (doc: PrintDocumentPayload) => void;
  closePrintDocument: () => void;

  // Deep-link prefill state
  preselectedPoId: string;
  setPreselectedPoId: (poId: string) => void;
  preselectedIssuePrefill: {
    requisitionId?: string;
    workOrderRef?: string;
    itemId?: string;
    recipientName?: string;
    departmentName?: string;
    quantity?: number;
  } | null;
  clearIssuePrefill: () => void;
  openIssueForRequisition: (req: Requisition, lineIndex?: number) => void;
  openReceiveForPo: (poId: string) => void;

  // Enhancements
  generateRequisitionFromReorder: () => void;
  scanBarcode: (barcode: string) => void;

  // Mutations
  saveItem: (payload: Omit<InventoryItem, 'id' | 'categoryName' | 'warehouseName' | 'supplierName' | 'lastMovementDate' | 'ageingDays' | 'monthlyConsumption' | 'velocity'> & { id?: string }) => void;
  submitGoodsReceipt: (input: SubmitGrnInput) => { ok: boolean; error?: string; grn?: GoodsReceivedNote };
  approveDraftGrn: (grnId: string) => void;
  issueStock: (input: IssueStockInput) => { ok: boolean; error?: string; issue?: StockIssue };
  createTransfer: (input: CreateTransferInput) => { ok: boolean; error?: string; transfer?: StockTransfer };
  transitionTransfer: (transferId: string, nextStatus: TransferStatus, note?: string) => { ok: boolean; error?: string };
  createAdjustment: (input: CreateAdjustmentInput) => { ok: boolean; error?: string; adjustment?: StockAdjustment };
  reviewAdjustment: (adjustmentId: string, decision: 'Approved' | 'Rejected', rejectionReason?: string) => void;
  reviewRequisition: (reqId: string, action: 'review' | 'management_approve' | 'reject' | 'fulfill_partial' | 'fulfill_complete', note?: string) => void;
  createReservation: (input: CreateReservationInput) => { ok: boolean; error?: string; reservation?: StockReservation };
  releaseReservation: (reservationId: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  pushToast: (toast: Omit<StorekeeperToast, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Live Badge Counts
  badgeCounts: {
    lowAndOutStock: number;
    pendingReceipts: number;
    pendingTransfers: number;
    pendingAdjustments: number;
    pendingRequisitions: number;
    activeReservations: number;
    unreadNotifications: number;
  };
}

const DEFAULT_SUBVIEW_BY_SECTION: Record<StorekeeperSectionId, StorekeeperSubViewId> = {
  overview: 'executive_overview',
  stock_management: 'product_catalogue',
  goods_receiving: 'po_receiving',
  stock_issues: 'issue_stock',
  stock_transfers: 'pending_transfers',
  stock_adjustments: 'new_adjustment',
  requisitions: 'requisition_inbox',
  reservations: 'reserved_stock',
  suppliers_procurement: 'purchase_orders',
  reports_analytics: 'report_valuation',
};

const StorekeeperContext = createContext<StorekeeperContextValue | null>(null);

export const StorekeeperProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeSection, setActiveSection] = useState<StorekeeperSectionId>('overview');
  const [activeSubView, setActiveSubView] = useState<StorekeeperSubViewId>('executive_overview');
  const [selectedWarehouseId, setSelectedWarehouseId] = useState<string>('all');
  const [reportingPeriod, setReportingPeriod] = useState<ReportingPeriod>('30d');
  const [globalSearch, setGlobalSearch] = useState<string>('');
  const [stockLevelStatusFilter, setStockLevelStatusFilter] = useState<string>('all');

  const [warehouses, setWarehouses] = useState<WarehouseLocation[]>(initialWarehouses);
  const [categories] = useState<ProductCategory[]>(initialCategories);
  const [uoms] = useState<UnitOfMeasure[]>(initialUoms);
  const [suppliers] = useState<Supplier[]>(initialSuppliers);
  const [items, setItems] = useState<InventoryItem[]>(initialInventoryItems);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>(initialPurchaseOrders);
  const [grns, setGrns] = useState<GoodsReceivedNote[]>(initialGrns);
  const [stockIssues, setStockIssues] = useState<StockIssue[]>(initialStockIssues);
  const [transfers, setTransfers] = useState<StockTransfer[]>(initialTransfers);
  const [adjustments, setAdjustments] = useState<StockAdjustment[]>(initialAdjustments);
  const [requisitions, setRequisitions] = useState<Requisition[]>(initialRequisitions);
  const [reservations, setReservations] = useState<StockReservation[]>(initialReservations);
  const [activities, setActivities] = useState<StorekeeperActivity[]>(initialActivities);
  const [notifications, setNotifications] = useState<StorekeeperNotification[]>(initialNotifications);
  const [toasts, setToasts] = useState<StorekeeperToast[]>([]);

  const [drawerItemId, setDrawerItemId] = useState<string | null>(null);
  const [itemFormState, setItemFormState] = useState<{ open: boolean; editItem: InventoryItem | null }>({
    open: false,
    editItem: null,
  });
  const [printDocument, setPrintDocument] = useState<PrintDocumentPayload | null>(null);
  const [preselectedPoId, setPreselectedPoId] = useState<string>('po-1');
  const [preselectedIssuePrefill, setPreselectedIssuePrefill] =
    useState<StorekeeperContextValue['preselectedIssuePrefill']>(null);

  // Fetch live ZemiFix API dataset if available
  useEffect(() => {
    async function fetchLiveStorekeeperData() {
      try {
        const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
        const resp = await fetch(`${origin}/api/dashboard/storekeeper/kpis`);
        if (!resp.ok) return;
        const json = await resp.json();
        if (json.parts && Array.isArray(json.parts) && json.parts.length > 0) {
          const liveItems = adaptPrismaPartsToInventoryItems(json.parts);
          setItems(liveItems);
        }
        if (json.stores && Array.isArray(json.stores) && json.stores.length > 0) {
          const liveStores = adaptPrismaStoresToWarehouseLocations(json.stores);
          setWarehouses(liveStores);
        }
        if (json.receipts && Array.isArray(json.receipts) && json.receipts.length > 0) {
          const liveGrns = adaptPrismaReceiptsToGrns(json.receipts);
          if (liveGrns.length > 0) setGrns(liveGrns);
        }
        if (json.transactions && Array.isArray(json.transactions) && json.transactions.length > 0) {
          const liveIssues = adaptPrismaTransactionsToIssues(json.transactions);
          if (liveIssues.length > 0) setStockIssues((prev) => [...liveIssues, ...prev]);
        }
      } catch (_err) {
        // Local state fallback
      }
    }
    fetchLiveStorekeeperData();
  }, []);

  // Expiry notification evaluation effect
  useEffect(() => {
    const expiringBatches = items.filter((i) => isApproachingExpiry(i, 60));
    if (expiringBatches.length > 0) {
      setNotifications((prev) => {
        const hasExpiryAlert = prev.some((n) => n.id === 'notif-exp-auto');
        if (hasExpiryAlert) return prev;
        return [
          {
            id: 'notif-exp-auto',
            title: 'Batch Expiry Exposure Alert',
            description: `${expiringBatches.length} batch-tracked SKU(s) expire within 60 days (${expiringBatches.map((b) => b.sku).join(', ')}).`,
            severity: 'warning',
            timestamp: 'Just now',
            read: false,
            targetSection: 'reports_analytics',
            targetSubView: 'report_ageing',
          },
          ...prev,
        ];
      });
    }
  }, [items]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<StorekeeperToast, 'id'>) => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { ...toast, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const appendActivity = useCallback((entry: Omit<StorekeeperActivity, 'id' | 'timestamp'>) => {
    setActivities((prev) => [
      {
        ...entry,
        id: generateId('act'),
        timestamp: new Date().toISOString(),
      },
      ...prev.slice(0, 24),
    ]);
  }, []);

  const navigateTo = useCallback((section: StorekeeperSectionId, subView?: StorekeeperSubViewId) => {
    setActiveSection(section);
    setActiveSubView(subView ?? DEFAULT_SUBVIEW_BY_SECTION[section]);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('workspace', section);
      window.history.pushState({}, '', url.toString());
    }
  }, []);

  const filteredItems = useMemo(() => {
    return items.filter((item) => selectedWarehouseId === 'all' || item.warehouseId === selectedWarehouseId);
  }, [items, selectedWarehouseId]);

  const openItemDrawer = useCallback((itemId: string) => setDrawerItemId(itemId), []);
  const closeItemDrawer = useCallback(() => setDrawerItemId(null), []);
  const openCreateItemModal = useCallback(() => setItemFormState({ open: true, editItem: null }), []);
  const openEditItemModal = useCallback((item: InventoryItem) => setItemFormState({ open: true, editItem: item }), []);
  const closeItemFormModal = useCallback(() => setItemFormState({ open: false, editItem: null }), []);
  const openPrintDocument = useCallback((doc: PrintDocumentPayload) => setPrintDocument(doc), []);
  const closePrintDocument = useCallback(() => setPrintDocument(null), []);
  const clearIssuePrefill = useCallback(() => setPreselectedIssuePrefill(null), []);

  const openReceiveForPo = useCallback(
    (poId: string) => {
      setPreselectedPoId(poId);
      navigateTo('goods_receiving', 'po_receiving');
    },
    [navigateTo]
  );

  const openIssueForRequisition = useCallback(
    (req: Requisition, lineIndex = 0) => {
      const targetLine = req.lines.find((l) => l.requestedQty > l.fulfilledQty) ?? req.lines[lineIndex];
      setPreselectedIssuePrefill({
        requisitionId: req.id,
        workOrderRef: req.workOrderRef,
        itemId: targetLine?.itemId,
        recipientName: req.requestedBy,
        departmentName: req.departmentName,
        quantity: targetLine ? Math.max(1, targetLine.requestedQty - targetLine.fulfilledQty) : 1,
      });
      navigateTo('stock_issues', 'issue_stock');
    },
    [navigateTo]
  );

  const scanBarcode = useCallback(
    (barcode: string) => {
      const clean = barcode.trim().toLowerCase();
      if (!clean) return;

      const matchedItem = items.find(
        (i) =>
          i.sku.toLowerCase() === clean ||
          i.partNumber.toLowerCase() === clean ||
          (i.batchNumber && i.batchNumber.toLowerCase() === clean)
      );

      if (matchedItem) {
        openItemDrawer(matchedItem.id);
        pushToast({
          type: 'success',
          title: 'Barcode Scanned',
          message: `Matched SKU ${matchedItem.sku} (${matchedItem.name}).`,
        });
      } else {
        pushToast({
          type: 'warning',
          title: 'Barcode Not Found',
          message: `No active catalogue SKU matches barcode "${barcode}".`,
        });
      }
    },
    [items, openItemDrawer, pushToast]
  );

  const generateRequisitionFromReorder = useCallback(() => {
    const lowItems = items.filter((i) => computeItemStatus(i) !== 'Healthy');
    if (lowItems.length === 0) {
      pushToast({
        type: 'info',
        title: 'No Low-Stock Items',
        message: 'All inventory items are currently above reorder thresholds.',
      });
      return;
    }

    const reqLines = lowItems.map((item) => {
      const suggestedQty = Math.max(1, item.maxLevel - item.onHand);
      return {
        id: generateId('reql'),
        itemId: item.id,
        sku: item.sku,
        itemName: item.name,
        uomCode: item.uomCode,
        requestedQty: suggestedQty,
        fulfilledQty: 0,
      };
    });

    const req: Requisition = {
      id: generateId('req'),
      reqNumber: generateDocNumber('REQ', requisitions.length + 900),
      sourceType: 'Branch',
      requestedBy: 'Kofi Boateng',
      departmentName: 'Central Warehouse Replenishment',
      warehouseId: warehouses[0]?.id ?? 'wh-acc',
      warehouseName: warehouses[0]?.name ?? 'Accra Head Office Central Store',
      requestedAt: new Date().toISOString(),
      neededBy: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
      priority: 'High',
      approvalStatus: 'Pending Management Approval',
      status: 'Pending',
      notes: `Auto-generated draft replenishment requisition for ${lowItems.length} low-stock SKU(s).`,
      lines: reqLines,
    };

    setRequisitions((prev) => [req, ...prev]);

    appendActivity({
      type: 'REQUISITION',
      reference: req.reqNumber,
      summary: `Generated draft replenishment requisition ${req.reqNumber} for ${lowItems.length} reorder item(s).`,
      actor: 'Kofi Boateng (Storekeeper)',
      warehouseName: req.warehouseName,
    });

    pushToast({
      type: 'success',
      title: 'Draft Requisition Generated',
      message: `${req.reqNumber} created with ${lowItems.length} low-stock item(s). Awaiting management sign-off.`,
    });

    navigateTo('requisitions', 'pending_requests');
  }, [items, requisitions.length, warehouses, appendActivity, pushToast, navigateTo]);

  const saveItem: StorekeeperContextValue['saveItem'] = useCallback(
    (payload) => {
      const cat = categories.find((c) => c.id === payload.categoryId);
      const wh = warehouses.find((w) => w.id === payload.warehouseId);
      const sup = suppliers.find((s) => s.id === payload.supplierId);

      if (!payload.id) {
        const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
        fetch(`${origin}/api/inventory/parts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            partNumber: payload.partNumber || payload.sku,
            name: payload.name,
            description: payload.description,
            category: payload.categoryId,
            uom: payload.uomCode,
            minStockLevel: payload.minLevel,
            maxStockLevel: payload.maxLevel,
            reorderLevel: payload.reorderPoint,
            standardCost: payload.unitCostWac,
          }),
        }).catch((_err) => {});
      }

      if (payload.id) {
        setItems((prev) =>
          prev.map((existing) =>
            existing.id === payload.id
              ? {
                  ...existing,
                  ...payload,
                  categoryName: cat?.name ?? existing.categoryName,
                  warehouseName: wh?.name ?? existing.warehouseName,
                  supplierName: sup?.name ?? existing.supplierName,
                  lastMovementDate: new Date().toISOString().slice(0, 10),
                }
              : existing
          )
        );
        appendActivity({
          type: 'CATALOGUE',
          reference: payload.sku,
          summary: `Updated catalogue item "${payload.name}" (${payload.sku}).`,
          actor: 'Kofi Boateng (Storekeeper)',
          warehouseName: wh?.name ?? 'Central Store',
        });
        pushToast({ type: 'success', title: 'Item Updated', message: `${payload.sku} — ${payload.name} saved.` });
      } else {
        const newItem: InventoryItem = {
          ...payload,
          id: generateId('itm'),
          categoryName: cat?.name ?? 'General',
          warehouseName: wh?.name ?? 'Accra Head Office Central Store',
          supplierName: sup?.name ?? 'Cummins Ghana Ltd',
          monthlyConsumption: 0,
          velocity: 'Medium',
          lastMovementDate: new Date().toISOString().slice(0, 10),
          ageingDays: 0,
        };
        setItems((prev) => [newItem, ...prev]);
        appendActivity({
          type: 'CATALOGUE',
          reference: newItem.sku,
          summary: `Created new SKU ${newItem.sku} (${newItem.name}) in ${newItem.warehouseName}.`,
          actor: 'Kofi Boateng (Storekeeper)',
          warehouseName: newItem.warehouseName,
        });
        pushToast({ type: 'success', title: 'Item Added to Catalogue', message: `${newItem.sku} created successfully.` });
      }
      setItemFormState({ open: false, editItem: null });
    },
    [categories, warehouses, suppliers, appendActivity, pushToast]
  );

  const submitGoodsReceipt = useCallback(
    (input: SubmitGrnInput): { ok: boolean; error?: string; grn?: GoodsReceivedNote } => {
      const po = purchaseOrders.find((p) => p.id === input.poId);
      if (!po) return { ok: false, error: 'Selected Purchase Order could not be found.' };

      const activeLines = input.lines.filter((l) => l.receivedNowQty > 0 || l.damagedQty > 0);
      if (activeLines.length === 0) {
        return { ok: false, error: 'Enter at least one received or damaged quantity before saving.' };
      }

      const grnLines: GRNLine[] = [];
      for (const lineInput of activeLines) {
        const poLine = po.lines.find((pl) => pl.id === lineInput.poLineId);
        if (!poLine) continue;
        const outstanding = poLine.orderedQty - poLine.receivedQty;
        if (lineInput.receivedNowQty < 0 || lineInput.damagedQty < 0) {
          return { ok: false, error: 'Quantities cannot be negative.' };
        }
        if (lineInput.receivedNowQty + lineInput.damagedQty > outstanding) {
          return {
            ok: false,
            error: `${poLine.sku}: Good + Damaged (${lineInput.receivedNowQty + lineInput.damagedQty}) exceeds outstanding PO quantity (${outstanding}).`,
          };
        }
        grnLines.push({
          poLineId: poLine.id,
          itemId: poLine.itemId,
          sku: poLine.sku,
          itemName: poLine.itemName,
          uomCode: poLine.uomCode,
          orderedQty: poLine.orderedQty,
          previouslyReceivedQty: poLine.receivedQty,
          receivedNowQty: lineInput.receivedNowQty,
          damagedQty: lineInput.damagedQty,
          batchNumber: lineInput.batchNumber?.trim() || undefined,
          expiryDate: lineInput.expiryDate?.trim() || undefined,
          unitCost: poLine.unitPrice,
        });
      }

      const hasDiscrepancy = grnLines.some((l) => l.damagedQty > 0);
      const status: GoodsReceivedNote['status'] =
        input.mode === 'draft' ? 'Draft' : hasDiscrepancy ? 'Discrepancy Flagged' : 'Approved';

      const grn: GoodsReceivedNote = {
        id: generateId('grn'),
        grnNumber: generateDocNumber('GRN', grns.length + 400),
        poId: po.id,
        poNumber: po.poNumber,
        supplierName: po.supplierName,
        warehouseId: po.warehouseId,
        warehouseName: po.warehouseName,
        deliveryReference: input.deliveryReference.trim() || `WB-${Date.now().toString().slice(-5)}`,
        receivedBy: 'Kofi Boateng',
        receivedAt: new Date().toISOString(),
        status,
        hasDiscrepancy,
        notes: input.notes.trim() || 'Received at warehouse bay and inspected.',
        lines: grnLines,
      };

      setGrns((prev) => [grn, ...prev]);

      if (input.mode === 'submit') {
        const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
        const firstLine = grnLines[0];
        if (firstLine) {
          fetch(`${origin}/api/inventory/receipts`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              transactionType: 'RECEIPT',
              storeId: po.warehouseId,
              partId: firstLine.itemId,
              quantity: firstLine.receivedNowQty,
              unitCost: firstLine.unitCost,
              referenceDoc: grn.grnNumber,
            }),
          }).catch((_err) => {});
        }

        setPurchaseOrders((prev) =>
          prev.map((curr) => {
            if (curr.id !== po.id) return curr;
            const updatedLines = curr.lines.map((pl) => {
              const matched = grnLines.find((gl) => gl.poLineId === pl.id);
              return matched ? { ...pl, receivedQty: pl.receivedQty + matched.receivedNowQty } : pl;
            });
            const allReceived = updatedLines.every((l) => l.receivedQty >= l.orderedQty);
            const anyReceived = updatedLines.some((l) => l.receivedQty > 0);
            return {
              ...curr,
              lines: updatedLines,
              status: allReceived ? 'Fully Received' : anyReceived ? 'Partially Received' : curr.status,
            };
          })
        );

        setItems((prev) =>
          prev.map((item) => {
            const matched = grnLines.find((gl) => gl.itemId === item.id);
            if (!matched || matched.receivedNowQty <= 0) return item;
            const totalBefore = item.onHand * item.unitCostWac;
            const incomingValue = matched.receivedNowQty * matched.unitCost;
            const newQty = item.onHand + matched.receivedNowQty;
            const nextWac = newQty > 0 ? Number(((totalBefore + incomingValue) / newQty).toFixed(2)) : item.unitCostWac;
            return {
              ...item,
              onHand: newQty,
              unitCostWac: nextWac,
              batchNumber: matched.batchNumber || item.batchNumber,
              expiryDate: matched.expiryDate || item.expiryDate,
              lastMovementDate: new Date().toISOString().slice(0, 10),
              ageingDays: 0,
            };
          })
        );

        appendActivity({
          type: 'RECEIPT',
          reference: grn.grnNumber,
          summary: `Posted ${grn.grnNumber} against ${po.poNumber} (${grnLines.reduce((s, l) => s + l.receivedNowQty, 0)} units accepted${hasDiscrepancy ? ', discrepancy flagged' : ''}).`,
          actor: 'Kofi Boateng (Storekeeper)',
          warehouseName: po.warehouseName,
        });

        pushToast({
          type: hasDiscrepancy ? 'warning' : 'success',
          title: hasDiscrepancy ? 'GRN Posted With Discrepancy' : 'Goods Receipt Posted',
          message: `${grn.grnNumber} updated stock balances${hasDiscrepancy ? ' and flagged damaged units' : ''}.`,
        });
      } else {
        appendActivity({
          type: 'RECEIPT',
          reference: grn.grnNumber,
          summary: `Saved Draft ${grn.grnNumber} against ${po.poNumber} (stock held pending submission).`,
          actor: 'Kofi Boateng (Storekeeper)',
          warehouseName: po.warehouseName,
        });
        pushToast({
          type: 'info',
          title: 'Draft GRN Saved',
          message: `${grn.grnNumber} saved as draft. Available stock was NOT incremented.`,
        });
      }

      return { ok: true, grn };
    },
    [purchaseOrders, grns.length, appendActivity, pushToast]
  );

  const approveDraftGrn = useCallback(
    (grnId: string) => {
      const target = grns.find((g) => g.id === grnId);
      if (!target || target.status !== 'Draft') return;

      const finalStatus: GoodsReceivedNote['status'] = target.hasDiscrepancy ? 'Discrepancy Flagged' : 'Approved';
      setGrns((prev) => prev.map((g) => (g.id === grnId ? { ...g, status: finalStatus } : g)));

      setPurchaseOrders((prev) =>
        prev.map((po) => {
          if (po.id !== target.poId) return po;
          const updatedLines = po.lines.map((pl) => {
            const gl = target.lines.find((l) => l.poLineId === pl.id);
            return gl ? { ...pl, receivedQty: pl.receivedQty + gl.receivedNowQty } : pl;
          });
          const allReceived = updatedLines.every((l) => l.receivedQty >= l.orderedQty);
          return { ...po, lines: updatedLines, status: allReceived ? 'Fully Received' : 'Partially Received' };
        })
      );

      setItems((prev) =>
        prev.map((item) => {
          const gl = target.lines.find((l) => l.itemId === item.id);
          if (!gl || gl.receivedNowQty <= 0) return item;
          return {
            ...item,
            onHand: item.onHand + gl.receivedNowQty,
            lastMovementDate: new Date().toISOString().slice(0, 10),
          };
        })
      );

      appendActivity({
        type: 'RECEIPT',
        reference: target.grnNumber,
        summary: `Approved Draft GRN ${target.grnNumber} and posted quantities to warehouse stock.`,
        actor: 'Kofi Boateng (Storekeeper)',
        warehouseName: target.warehouseName,
      });
      pushToast({ type: 'success', title: 'Draft GRN Posted', message: `${target.grnNumber} is now posted to available stock.` });
    },
    [grns, appendActivity, pushToast]
  );

  const issueStock = useCallback(
    (input: IssueStockInput): { ok: boolean; error?: string; issue?: StockIssue } => {
      const item = items.find((i) => i.id === input.itemId);
      if (!item) return { ok: false, error: 'Selected item not found.' };
      if (input.quantity <= 0) return { ok: false, error: 'Issue quantity must be greater than zero.' };

      const available = computeAvailableQty(item);
      const linkedReservation = input.consumeReservationId
        ? reservations.find((r) => r.id === input.consumeReservationId && r.status === 'Active')
        : undefined;
      const maxAllowed = linkedReservation ? available + linkedReservation.reservedQty : available;

      if (input.quantity > maxAllowed) {
        return {
          ok: false,
          error: `Insufficient available stock for ${item.sku}. Available: ${available} ${item.uomCode} (On Hand: ${item.onHand}, Reserved: ${item.reserved}).`,
        };
      }

      const wh = warehouses.find((w) => w.id === input.warehouseId) ?? warehouses[0];
      const req = input.requisitionId ? requisitions.find((r) => r.id === input.requisitionId) : undefined;

      const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
      fetch(`${origin}/api/inventory/issues`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workOrderId: input.workOrderRef,
          storeId: wh.id,
          partId: item.id,
          quantity: input.quantity,
        }),
      }).catch((_err) => {});

      const issue: StockIssue = {
        id: generateId('iss'),
        issueNumber: generateDocNumber('ISS', stockIssues.length + 1180),
        issueType: input.issueType,
        workOrderRef: input.workOrderRef?.trim() || req?.workOrderRef || undefined,
        requisitionRef: req?.reqNumber,
        itemId: item.id,
        sku: item.sku,
        itemName: item.name,
        uomCode: item.uomCode,
        warehouseId: wh.id,
        warehouseName: wh.name,
        binLocation: item.binLocation,
        quantity: input.quantity,
        unitCost: item.unitCostWac,
        totalCost: Number((input.quantity * item.unitCostWac).toFixed(2)),
        recipientName: input.recipientName.trim() || 'Technician Crew',
        departmentName: input.departmentName.trim() || 'Engineering & Maintenance',
        issuedBy: 'Kofi Boateng',
        issuedAt: new Date().toISOString(),
        notes: input.notes.trim() || 'Issued against maintenance operations.',
      };

      setStockIssues((prev) => [issue, ...prev]);

      setItems((prev) =>
        prev.map((curr) => {
          if (curr.id !== item.id) return curr;
          const releaseReserved = linkedReservation ? Math.min(curr.reserved, linkedReservation.reservedQty) : 0;
          return {
            ...curr,
            onHand: Math.max(0, Number((curr.onHand - input.quantity).toFixed(2))),
            reserved: Math.max(0, Number((curr.reserved - releaseReserved).toFixed(2))),
            lastMovementDate: new Date().toISOString().slice(0, 10),
          };
        })
      );

      if (linkedReservation) {
        setReservations((prev) =>
          prev.map((r) => (r.id === linkedReservation.id ? { ...r, status: 'Consumed' } : r))
        );
      }

      if (req) {
        setRequisitions((prev) =>
          prev.map((curr) => {
            if (curr.id !== req.id) return curr;
            const updatedLines = curr.lines.map((ln) =>
              ln.itemId === item.id
                ? { ...ln, fulfilledQty: Math.min(ln.requestedQty, ln.fulfilledQty + input.quantity) }
                : ln
            );
            const allFulfilled = updatedLines.every((l) => l.fulfilledQty >= l.requestedQty);
            const anyFulfilled = updatedLines.some((l) => l.fulfilledQty > 0);
            return {
              ...curr,
              lines: updatedLines,
              status: allFulfilled ? 'Fulfilled' : anyFulfilled ? 'Partially Fulfilled' : curr.status,
            };
          })
        );
      }

      appendActivity({
        type: 'ISSUE',
        reference: issue.issueNumber,
        summary: `Issued ${issue.quantity} ${issue.uomCode} of ${issue.sku} to ${issue.recipientName}${issue.workOrderRef ? ` (${issue.workOrderRef})` : ''}.`,
        actor: 'Kofi Boateng (Storekeeper)',
        warehouseName: wh.name,
      });

      pushToast({
        type: 'success',
        title: 'Stock Issued',
        message: `${issue.issueNumber}: ${issue.quantity} ${issue.uomCode} issued to ${issue.recipientName}.`,
      });

      return { ok: true, issue };
    },
    [items, reservations, warehouses, requisitions, stockIssues.length, appendActivity, pushToast]
  );

  const createTransfer = useCallback(
    (input: CreateTransferInput): { ok: boolean; error?: string; transfer?: StockTransfer } => {
      if (input.sourceWarehouseId === input.destWarehouseId) {
        return { ok: false, error: 'Source and destination warehouses must be different.' };
      }
      if (input.lines.length === 0 || input.lines.some((l) => l.quantity <= 0)) {
        return { ok: false, error: 'Add at least one item with quantity greater than zero.' };
      }

      const sourceWh = warehouses.find((w) => w.id === input.sourceWarehouseId);
      const destWh = warehouses.find((w) => w.id === input.destWarehouseId);
      if (!sourceWh || !destWh) return { ok: false, error: 'Invalid warehouse selection.' };

      const mappedLines = [];
      for (const l of input.lines) {
        const itm = items.find((i) => i.id === l.itemId);
        if (!itm) continue;
        const avail = computeAvailableQty(itm);
        if (l.quantity > avail) {
          return { ok: false, error: `${itm.sku}: Requested transfer (${l.quantity}) exceeds available stock (${avail}).` };
        }
        mappedLines.push({
          itemId: itm.id,
          sku: itm.sku,
          itemName: itm.name,
          uomCode: itm.uomCode,
          quantity: l.quantity,
          unitCost: itm.unitCostWac,
        });
      }

      const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
      fetch(`${origin}/api/inventory/transfers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sourceStoreId: input.sourceWarehouseId,
          destinationStoreId: input.destWarehouseId,
          partId: mappedLines[0]?.itemId,
          quantity: mappedLines[0]?.quantity,
          notes: input.reason,
        }),
      }).catch((_err) => {});

      const initialStatus: TransferStatus = input.submitImmediately ? 'Pending Approval' : 'Draft';
      const nowLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const transfer: StockTransfer = {
        id: generateId('trf'),
        transferNumber: generateDocNumber('TRF', transfers.length + 210),
        sourceWarehouseId: sourceWh.id,
        sourceWarehouseName: sourceWh.name,
        destWarehouseId: destWh.id,
        destWarehouseName: destWh.name,
        reason: input.reason.trim() || 'Inter-warehouse stock balancing',
        requestedBy: 'Kofi Boateng',
        createdAt: new Date().toISOString(),
        expectedArrival: input.expectedArrival || '2026-11-28',
        status: initialStatus,
        lines: mappedLines,
        timeline: input.submitImmediately
          ? [
              { status: 'Draft', actor: 'Kofi Boateng', timestamp: nowLabel, note: 'Transfer order created.' },
              { status: 'Submitted', actor: 'Kofi Boateng', timestamp: nowLabel, note: 'Submitted for dispatch approval.' },
              { status: 'Pending Approval', actor: 'System Workflow', timestamp: nowLabel, note: 'Awaiting operations manager approval.' },
            ]
          : [{ status: 'Draft', actor: 'Kofi Boateng', timestamp: nowLabel, note: 'Saved as draft transfer.' }],
      };

      setTransfers((prev) => [transfer, ...prev]);
      appendActivity({
        type: 'TRANSFER',
        reference: transfer.transferNumber,
        summary: `${input.submitImmediately ? 'Submitted' : 'Drafted'} transfer ${transfer.transferNumber} (${sourceWh.code} → ${destWh.code}).`,
        actor: 'Kofi Boateng (Storekeeper)',
        warehouseName: sourceWh.name,
      });
      pushToast({
        type: 'success',
        title: input.submitImmediately ? 'Transfer Submitted for Approval' : 'Transfer Draft Saved',
        message: `${transfer.transferNumber} (${sourceWh.code} → ${destWh.code}).`,
      });
      return { ok: true, transfer };
    },
    [warehouses, items, transfers.length, appendActivity, pushToast]
  );

  const transitionTransfer = useCallback(
    (transferId: string, nextStatus: TransferStatus, note?: string): { ok: boolean; error?: string } => {
      const trf = transfers.find((t) => t.id === transferId);
      if (!trf) return { ok: false, error: 'Transfer record not found.' };

      const nowLabel = new Date().toISOString().slice(0, 16).replace('T', ' ');
      const actor =
        nextStatus === 'Approved' || nextStatus === 'Rejected'
          ? 'Isaac Mensah (Operations Manager)'
          : 'Kofi Boateng (Storekeeper)';

      if (nextStatus === 'Dispatched') {
        for (const line of trf.lines) {
          const item = items.find((i) => i.id === line.itemId);
          if (item && line.quantity > computeAvailableQty(item)) {
            return {
              ok: false,
              error: `Cannot dispatch: ${item.sku} has only ${computeAvailableQty(item)} available.`,
            };
          }
        }
        setItems((prev) =>
          prev.map((item) => {
            const matched = trf.lines.find((l) => l.itemId === item.id);
            if (!matched) return item;
            return {
              ...item,
              onHand: Math.max(0, item.onHand - matched.quantity),
              lastMovementDate: new Date().toISOString().slice(0, 10),
            };
          })
        );
      }

      if (nextStatus === 'Completed' && trf.status === 'Received') {
        setItems((prev) =>
          prev.map((item) => {
            const matched = trf.lines.find((l) => l.itemId === item.id && item.warehouseId === trf.destWarehouseId);
            if (!matched) return item;
            return {
              ...item,
              onHand: item.onHand + matched.quantity,
              lastMovementDate: new Date().toISOString().slice(0, 10),
            };
          })
        );
      }

      setTransfers((prev) =>
        prev.map((t) =>
          t.id === transferId
            ? {
                ...t,
                status: nextStatus,
                rejectionReason: nextStatus === 'Rejected' ? note || t.rejectionReason : t.rejectionReason,
                timeline: [
                  ...t.timeline,
                  {
                    status: nextStatus,
                    actor,
                    timestamp: nowLabel,
                    note: note || `Status updated to ${nextStatus}.`,
                  },
                ],
              }
            : t
        )
      );

      appendActivity({
        type: 'TRANSFER',
        reference: trf.transferNumber,
        summary: `Transfer ${trf.transferNumber} transitioned to ${nextStatus}.`,
        actor,
        warehouseName: trf.sourceWarehouseName,
      });
      pushToast({
        type: nextStatus === 'Rejected' || nextStatus === 'Cancelled' ? 'warning' : 'success',
        title: `Transfer ${nextStatus}`,
        message: `${trf.transferNumber} is now ${nextStatus}.`,
      });
      return { ok: true };
    },
    [transfers, items, appendActivity, pushToast]
  );

  const createAdjustment = useCallback(
    (input: CreateAdjustmentInput): { ok: boolean; error?: string; adjustment?: StockAdjustment } => {
      const item = items.find((i) => i.id === input.itemId);
      const wh = warehouses.find((w) => w.id === input.warehouseId);
      if (!item || !wh) return { ok: false, error: 'Select a valid warehouse and inventory item.' };
      if (input.physicalQty < 0) return { ok: false, error: 'Physical quantity cannot be negative.' };
      if (!input.notes.trim()) return { ok: false, error: 'Provide an audit justification note.' };

      const variance = Number((input.physicalQty - item.onHand).toFixed(2));
      if (variance === 0) {
        return { ok: false, error: 'Physical count matches system quantity (0 variance). No adjustment needed.' };
      }

      const origin = typeof window !== 'undefined' && window.location?.origin ? window.location.origin : '';
      fetch(`${origin}/api/inventory/adjustments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          storeId: input.warehouseId,
          partId: input.itemId,
          countedQuantity: input.physicalQty,
          reason: input.reason,
        }),
      }).catch((_err) => {});

      const adj: StockAdjustment = {
        id: generateId('adj'),
        adjustmentNumber: generateDocNumber('ADJ', adjustments.length + 115),
        warehouseId: wh.id,
        warehouseName: wh.name,
        itemId: item.id,
        sku: item.sku,
        itemName: item.name,
        uomCode: item.uomCode,
        reason: input.reason,
        systemQty: item.onHand,
        physicalQty: input.physicalQty,
        varianceQty: variance,
        unitCost: item.unitCostWac,
        valueImpact: Number((variance * item.unitCostWac).toFixed(2)),
        notes: input.notes.trim(),
        attachments: input.attachments,
        requestedBy: 'Kofi Boateng',
        requestedAt: new Date().toISOString(),
        status: 'Pending Approval',
      };

      setAdjustments((prev) => [adj, ...prev]);
      appendActivity({
        type: 'ADJUSTMENT',
        reference: adj.adjustmentNumber,
        summary: `Submitted adjustment ${adj.adjustmentNumber} (${variance > 0 ? `+${variance}` : variance} ${item.uomCode} on ${item.sku}) — awaiting authorization.`,
        actor: 'Kofi Boateng (Storekeeper)',
        warehouseName: wh.name,
      });
      pushToast({
        type: 'info',
        title: 'Adjustment Queued for Authorization',
        message: `${adj.adjustmentNumber} submitted. Stock balances remain locked until approved.`,
      });
      return { ok: true, adjustment: adj };
    },
    [items, warehouses, adjustments.length, appendActivity, pushToast]
  );

  const reviewAdjustment = useCallback(
    (adjustmentId: string, decision: 'Approved' | 'Rejected', rejectionReason?: string) => {
      const target = adjustments.find((a) => a.id === adjustmentId);
      if (!target || target.status !== 'Pending Approval') return;

      setAdjustments((prev) =>
        prev.map((a) =>
          a.id === adjustmentId
            ? {
                ...a,
                status: decision,
                reviewedBy: 'Kwabena Mensah (Finance Controller)',
                reviewedAt: new Date().toISOString(),
                rejectionReason: decision === 'Rejected' ? rejectionReason : undefined,
              }
            : a
        )
      );

      if (decision === 'Approved') {
        setItems((prev) =>
          prev.map((item) =>
            item.id === target.itemId
              ? {
                  ...item,
                  onHand: Math.max(0, target.physicalQty),
                  lastMovementDate: new Date().toISOString().slice(0, 10),
                }
              : item
          )
        );
      }

      appendActivity({
        type: 'ADJUSTMENT',
        reference: target.adjustmentNumber,
        summary: `${decision} adjustment ${target.adjustmentNumber} for ${target.sku}.`,
        actor: 'Kwabena Mensah (Finance Controller)',
        warehouseName: target.warehouseName,
      });
      pushToast({
        type: decision === 'Approved' ? 'success' : 'warning',
        title: `Adjustment ${decision}`,
        message:
          decision === 'Approved'
            ? `${target.adjustmentNumber} authorized and inventory ledger updated.`
            : `${target.adjustmentNumber} rejected; stock balance unchanged.`,
      });
    },
    [adjustments, appendActivity, pushToast]
  );

  const reviewRequisition = useCallback(
    (
      reqId: string,
      action: 'review' | 'management_approve' | 'reject' | 'fulfill_partial' | 'fulfill_complete',
      note?: string
    ) => {
      const target = requisitions.find((r) => r.id === reqId);
      if (!target) return;

      setRequisitions((prev) =>
        prev.map((r) => {
          if (r.id !== reqId) return r;
          if (action === 'review') {
            return { ...r, status: 'Under Review' };
          }
          if (action === 'management_approve') {
            return { ...r, approvalStatus: 'Management Approved', status: 'Approved' };
          }
          if (action === 'reject') {
            return {
              ...r,
              approvalStatus: 'Rejected',
              status: 'Rejected',
              rejectionReason: note?.trim() || 'Rejected by management / storekeeper review.',
            };
          }
          if (action === 'fulfill_partial') {
            return {
              ...r,
              status: 'Partially Fulfilled',
              lines: r.lines.map((l) => ({
                ...l,
                fulfilledQty: Math.max(l.fulfilledQty, Math.floor(l.requestedQty / 2) || 1),
              })),
            };
          }
          return {
            ...r,
            status: 'Fulfilled',
            lines: r.lines.map((l) => ({ ...l, fulfilledQty: l.requestedQty })),
          };
        })
      );

      const labelMap = {
        review: 'Marked Under Review',
        management_approve: 'Management Approved',
        reject: 'Rejected',
        fulfill_partial: 'Partially Fulfilled',
        fulfill_complete: 'Fulfilled',
      };

      appendActivity({
        type: 'REQUISITION',
        reference: target.reqNumber,
        summary: `Requisition ${target.reqNumber}: ${labelMap[action]}.`,
        actor: action === 'management_approve' ? 'Isaac Mensah (Manager)' : 'Kofi Boateng (Storekeeper)',
        warehouseName: target.warehouseName,
      });

      pushToast({
        type: action === 'reject' ? 'warning' : 'success',
        title: `Requisition ${labelMap[action]}`,
        message: `${target.reqNumber} updated.`,
      });
    },
    [requisitions, appendActivity, pushToast]
  );

  const createReservation = useCallback(
    (input: CreateReservationInput): { ok: boolean; error?: string; reservation?: StockReservation } => {
      const item = items.find((i) => i.id === input.itemId);
      if (!item) return { ok: false, error: 'Inventory item not found.' };
      if (input.reservedQty <= 0) return { ok: false, error: 'Reserved quantity must be greater than zero.' };

      const available = computeAvailableQty(item);
      if (input.reservedQty > available) {
        return {
          ok: false,
          error: `Cannot reserve ${input.reservedQty} ${item.uomCode}. Only ${available} ${item.uomCode} currently available.`,
        };
      }

      const reservation: StockReservation = {
        id: generateId('res'),
        reservationNumber: generateDocNumber('RSV', reservations.length + 88),
        workOrderRef: input.workOrderRef.trim() || 'WO-2026-NEW',
        requisitionRef: input.requisitionRef?.trim() || undefined,
        itemId: item.id,
        sku: item.sku,
        itemName: item.name,
        uomCode: item.uomCode,
        warehouseId: item.warehouseId,
        warehouseName: item.warehouseName,
        reservedQty: input.reservedQty,
        reservedBy: 'Kofi Boateng',
        reservedFor: input.reservedFor.trim() || 'Assigned Maintenance Crew',
        reservedAt: new Date().toISOString(),
        expiresAt: input.expiresAt || '2026-11-30',
        status: 'Active',
      };

      setReservations((prev) => [reservation, ...prev]);
      setItems((prev) =>
        prev.map((curr) => (curr.id === item.id ? { ...curr, reserved: curr.reserved + input.reservedQty } : curr))
      );

      appendActivity({
        type: 'RESERVATION',
        reference: reservation.reservationNumber,
        summary: `Reserved ${reservation.reservedQty} ${reservation.uomCode} of ${reservation.sku} for ${reservation.workOrderRef}.`,
        actor: 'Kofi Boateng (Storekeeper)',
        warehouseName: item.warehouseName,
      });

      pushToast({
        type: 'success',
        title: 'Stock Reserved',
        message: `${reservation.reservationNumber}: ${reservation.reservedQty} ${reservation.uomCode} locked for ${reservation.workOrderRef}.`,
      });
      return { ok: true, reservation };
    },
    [items, reservations.length, appendActivity, pushToast]
  );

  const releaseReservation = useCallback(
    (reservationId: string) => {
      const target = reservations.find((r) => r.id === reservationId && r.status === 'Active');
      if (!target) return;

      setReservations((prev) =>
        prev.map((r) => (r.id === reservationId ? { ...r, status: 'Released' } : r))
      );
      setItems((prev) =>
        prev.map((item) =>
          item.id === target.itemId
            ? { ...item, reserved: Math.max(0, item.reserved - target.reservedQty) }
            : item
        )
      );

      appendActivity({
        type: 'RESERVATION',
        reference: target.reservationNumber,
        summary: `Released reservation ${target.reservationNumber} (${target.reservedQty} ${target.uomCode} of ${target.sku}) back to general available stock.`,
        actor: 'Kofi Boateng (Storekeeper)',
        warehouseName: target.warehouseName,
      });
      pushToast({
        type: 'info',
        title: 'Reservation Released',
        message: `${target.reservedQty} ${target.uomCode} of ${target.sku} returned to available stock.`,
      });
    },
    [reservations, appendActivity, pushToast]
  );

  const markNotificationRead = useCallback((id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, []);

  const badgeCounts = useMemo(() => {
    const lowAndOutStock = filteredItems.filter((i) => computeItemStatus(i) !== 'Healthy').length;
    const pendingReceipts = purchaseOrders.filter((p) => p.status !== 'Fully Received').length;
    const pendingTransfers = transfers.filter((t) =>
      ['Draft', 'Submitted', 'Pending Approval', 'Approved', 'Dispatched', 'Received'].includes(t.status)
    ).length;
    const pendingAdjustments = adjustments.filter((a) => a.status === 'Pending Approval').length;
    const pendingRequisitions = requisitions.filter((r) =>
      ['Pending', 'Under Review', 'Approved', 'Partially Fulfilled'].includes(r.status)
    ).length;
    const activeReservations = reservations.filter((r) => r.status === 'Active').length;
    const unreadNotifications = notifications.filter((n) => !n.read).length;

    return {
      lowAndOutStock,
      pendingReceipts,
      pendingTransfers,
      pendingAdjustments,
      pendingRequisitions,
      activeReservations,
      unreadNotifications,
    };
  }, [filteredItems, purchaseOrders, transfers, adjustments, requisitions, reservations, notifications]);

  const value: StorekeeperContextValue = {
    activeSection,
    activeSubView,
    navigateTo,
    selectedWarehouseId,
    setSelectedWarehouseId,
    reportingPeriod,
    setReportingPeriod,
    globalSearch,
    setGlobalSearch,
    stockLevelStatusFilter,
    setStockLevelStatusFilter,
    warehouses,
    categories,
    uoms,
    items,
    filteredItems,
    purchaseOrders,
    grns,
    stockIssues,
    transfers,
    adjustments,
    requisitions,
    reservations,
    suppliers,
    activities,
    notifications,
    monthlySeries: monthlyAnalyticsSeries,
    toasts,
    drawerItemId,
    openItemDrawer,
    closeItemDrawer,
    itemFormState,
    openCreateItemModal,
    openEditItemModal,
    closeItemFormModal,
    printDocument,
    openPrintDocument,
    closePrintDocument,
    preselectedPoId,
    setPreselectedPoId,
    preselectedIssuePrefill,
    clearIssuePrefill,
    openIssueForRequisition,
    openReceiveForPo,
    generateRequisitionFromReorder,
    scanBarcode,
    saveItem,
    submitGoodsReceipt,
    approveDraftGrn,
    issueStock,
    createTransfer,
    transitionTransfer,
    createAdjustment,
    reviewAdjustment,
    reviewRequisition,
    createReservation,
    releaseReservation,
    markNotificationRead,
    markAllNotificationsRead,
    pushToast,
    dismissToast,
    badgeCounts,
  };

  return <StorekeeperContext.Provider value={value}>{children}</StorekeeperContext.Provider>;
};

export function useStorekeeper() {
  const ctx = useContext(StorekeeperContext);
  if (!ctx) throw new Error('useStorekeeper must be used within a StorekeeperProvider');
  return ctx;
}
