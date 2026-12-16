import type {
  GoodsReceivedNote,
  InventoryItem,
  StockIssue,
  Supplier,
  WarehouseLocation,
} from '../types';

export interface StorekeeperKpiApiResponse {
  totalParts: number;
  outOfStock: number;
  lowStock: number;
  valuation: number;
  parts: any[];
  stores: any[];
  receipts: any[];
  transactions: any[];
  reorderRecommendations: any[];
}

export function adaptPrismaPartsToInventoryItems(prismaParts: any[]): InventoryItem[] {
  if (!Array.isArray(prismaParts)) return [];

  return prismaParts.map((p, idx) => {
    const stockRow = p.stocks?.[0];
    const store = stockRow?.store;
    const onHand = Number(stockRow?.quantityOnHand ?? 0);
    const reserved = Number(stockRow?.quantityReserved ?? 0);
    const minLevel = Number(p.minStockLevel ?? 5);
    const reorderPoint = Number(p.reorderLevel ?? 10);
    const maxLevel = Number(p.maxStockLevel ?? 50);
    const unitCostWac = Number(stockRow?.averageUnitCost ?? p.standardCost ?? p.averageCost ?? 100);

    return {
      id: p.id ?? `part-${idx}`,
      sku: p.partNumber ?? `SKU-${idx}`,
      partNumber: p.partNumber ?? `SKU-${idx}`,
      name: p.name ?? 'Unspecified Spare Part',
      description: p.description ?? `${p.name} maintenance part.`,
      categoryId: p.category ?? 'cat-spares',
      categoryName: p.category ? String(p.category).replace(/_/g, ' ') : 'Spare Parts',
      uomCode: p.uom ?? 'PCS',
      warehouseId: store?.id ?? 'wh-main',
      warehouseName: store?.name ?? 'Accra Head Office Central Store',
      binLocation: stockRow?.binLocation ?? `Z1-A0${(idx % 8) + 1}`,
      onHand,
      reserved,
      minLevel,
      reorderPoint,
      maxLevel,
      unitCostWac,
      batchTracked: Boolean(p.barcode),
      serialTracked: false,
      batchNumber: p.barcode ?? undefined,
      supplierId: p.preferredVendor ?? 'sup-1',
      supplierName: p.preferredVendor ? `Vendor ${p.preferredVendor}` : 'Cummins Ghana Ltd',
      leadTimeDays: 7,
      monthlyConsumption: Math.max(1, Math.floor(onHand * 0.2)),
      velocity: onHand > 50 ? 'Fast' : onHand > 10 ? 'Medium' : 'Slow',
      lastMovementDate: p.updatedAt ? new Date(p.updatedAt).toISOString().slice(0, 10) : '2026-11-20',
      ageingDays: (idx * 7) % 120,
    };
  });
}

export function adaptPrismaStoresToWarehouseLocations(prismaStores: any[]): WarehouseLocation[] {
  if (!Array.isArray(prismaStores)) return [];

  return prismaStores.map((s, idx) => ({
    id: s.id ?? `store-${idx}`,
    code: s.code ?? `STR-${idx + 1}`,
    name: s.name ?? `Warehouse ${idx + 1}`,
    branchName: s.branch?.name ?? 'Accra Main Branch',
    type: s.type === 'MAIN' ? 'Central Store' : s.type === 'DEPARTMENT' ? 'Workshop Store' : 'Regional Warehouse',
    zoneCount: 4,
    binCount: 120,
    managerName: s.managerUser?.name ?? 'Kofi Boateng',
    contactPhone: '+233 24 555 0192',
    utilizationPct: 65 + (idx * 5) % 30,
    status: 'Active',
  }));
}

export function adaptPrismaReceiptsToGrns(prismaReceipts: any[]): GoodsReceivedNote[] {
  if (!Array.isArray(prismaReceipts)) return [];

  return prismaReceipts.map((g, idx) => ({
    id: g.id ?? `grn-${idx}`,
    grnNumber: g.grnNumber ?? `GRN-2026-${1000 + idx}`,
    poId: g.poId ?? `po-${idx}`,
    poNumber: g.po?.poNumber ?? `PO-2026-${400 + idx}`,
    supplierName: g.vendor?.registeredName ?? 'Cummins Ghana Ltd',
    warehouseId: g.storeId ?? 'wh-main',
    warehouseName: 'Accra Head Office Central Store',
    deliveryReference: g.invoiceReference ?? `WB-2026-${800 + idx}`,
    receivedBy: 'Kofi Boateng',
    receivedAt: g.createdAt ? new Date(g.createdAt).toISOString() : new Date().toISOString(),
    status: g.status === 'ACCEPTED' ? 'Approved' : 'Discrepancy Flagged',
    hasDiscrepancy: g.status !== 'ACCEPTED',
    notes: g.notes ?? 'Received and inspected at warehouse bay.',
    lines: (g.items ?? []).map((l: any, lIdx: number) => ({
      poLineId: l.poItemId ?? `line-${lIdx}`,
      itemId: l.partId ?? `part-${lIdx}`,
      sku: l.part?.partNumber ?? `SKU-${lIdx}`,
      itemName: l.part?.name ?? 'Spare Item',
      uomCode: l.part?.uom ?? 'PCS',
      orderedQty: Number(l.quantityReceived ?? 10),
      previouslyReceivedQty: 0,
      receivedNowQty: Number(l.quantityAccepted ?? l.quantityReceived ?? 10),
      damagedQty: Number(l.quantityRejected ?? 0),
      unitCost: Number(l.unitCost ?? 150),
    })),
  }));
}

export function adaptPrismaTransactionsToIssues(prismaTxns: any[]): StockIssue[] {
  if (!Array.isArray(prismaTxns)) return [];

  const issueTxns = prismaTxns.filter((t) => t.transactionType === 'ISSUE');

  return issueTxns.map((t, idx) => {
    const qty = Number(t.quantity ?? 1);
    const unitCost = Number(t.unitCost ?? 100);
    const totalCost = Number(t.totalCost ?? (qty * unitCost || 100));

    return {
      id: t.id ?? `iss-${idx}`,
      issueNumber: t.transactionRef ?? `ISS-2026-${1100 + idx}`,
      issueType: 'Work Order',
      workOrderRef: t.referenceDoc ?? 'WO-2026-4418',
      itemId: t.partId ?? `part-${idx}`,
      sku: t.part?.partNumber ?? `SKU-${idx}`,
      itemName: t.part?.name ?? 'Spare Part',
      uomCode: 'PCS',
      warehouseId: t.storeId ?? 'wh-main',
      warehouseName: t.store?.name ?? 'Accra Head Office Central Store',
      binLocation: 'Z1-A01',
      quantity: qty,
      unitCost,
      totalCost,
      recipientName: t.actingUser?.name ?? 'Kwesi Mensah',
      departmentName: 'Engineering & Maintenance',
      issuedBy: t.actingUser?.name ?? 'Kofi Boateng',
      issuedAt: t.createdAt ? new Date(t.createdAt).toISOString() : new Date().toISOString(),
      notes: t.referenceDoc ? `Issued to work order ${t.referenceDoc}` : 'Material issue',
    };
  });
}
