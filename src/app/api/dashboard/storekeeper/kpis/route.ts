import { NextResponse } from 'next/server';
import { hasPermission } from '@/src/lib/auth';
import { withApiSecurity } from '@/src/lib/authWrapper';
import { getReorderRecommendations } from '@/src/lib/services/inventoryService';

function canReadStock(user: { role?: { name?: string } }) {
  return (
    hasPermission(user as any, 'inventory', 'read') ||
    hasPermission(user as any, 'stock', 'issue') ||
    hasPermission(user as any, 'stock', 'read') ||
    /storekeeper|inventory/i.test(user.role?.name ?? '')
  );
}

/**
 * Storekeeper comprehensive inventory dataset for signed-in storekeepers/inventory managers.
 */
export const GET = withApiSecurity(
  { realm: 'STAFF' },
  async (_req, { user, tx }) => {
    if (!user || !canReadStock(user)) {
      return NextResponse.json({ error: 'FORBIDDEN: Inventory access is required.' }, { status: 403 });
    }

    const branchScope = user.accessScope === 'Company' ? {} : { branchId: user.branchId };

    const [totalParts, outOfStock, stocks, valuationResult, parts, stores, receipts, transactions, reorderRecommendations] = await Promise.all([
      tx.part.count({ where: { isActive: true, deletedAt: null } }),
      tx.stock.count({ where: { quantityOnHand: { lte: 0 } } }),
      tx.stock.findMany({ include: { part: { select: { reorderLevel: true } } } }),
      tx.stock.aggregate({ _sum: { totalValue: true } }),
      tx.part.findMany({
        where: { deletedAt: null, isActive: true },
        include: {
          stocks: {
            include: { store: { select: { id: true, name: true, code: true } } },
          },
        },
        orderBy: { partNumber: 'asc' },
        take: 50,
      }),
      tx.store.findMany({
        where: { deletedAt: null, ...branchScope },
        include: {
          branch: { select: { name: true, code: true } },
          managerUser: { select: { name: true, email: true } },
        },
        orderBy: { code: 'asc' },
      }),
      tx.goodsReceivedNote.findMany({
        include: {
          po: { select: { poNumber: true } },
          vendor: { select: { registeredName: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      tx.stockTransaction.findMany({
        include: {
          store: { select: { name: true, code: true } },
          part: { select: { partNumber: true, name: true } },
          actingUser: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 30,
      }),
      getReorderRecommendations(user, tx),
    ]);

    const lowStock = stocks.filter(
      (s) => Number(s.quantityOnHand) > 0 && Number(s.quantityOnHand) <= Number(s.part.reorderLevel)
    ).length;

    return NextResponse.json({
      totalParts,
      outOfStock,
      lowStock,
      valuation: valuationResult._sum.totalValue ?? 0,
      parts,
      stores,
      receipts,
      transactions,
      reorderRecommendations,
    });
  }
);
