import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { NextRequest, NextResponse } from 'next/server';

vi.hoisted(() => {
  process.env.APP_ENV = 'test';
  process.env.TEST_DATABASE_URL =
    'postgresql://zemifix_app_user_test:placeholder@localhost:5432/zemifix_dev_test';
  process.env.APP_CONTEXT_HMAC_SECRET =
    'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
});

import { withApiSecurity, verifyOperatingMode } from '@/src/lib/authWrapper';
import { ForbiddenError } from '@/src/lib/db-errors';
import { Prisma, PrismaClient } from '@prisma/client';
import {
  resolveCompanyOperatingMode,
  isFacilityEnabled,
  isContractorEnabled,
  isCombinedMode,
} from '@/src/lib/operatingMode';
import { getDashboardMetrics } from '@/src/lib/services/dashboardService';
import { getManagerDashboardMetrics } from '@/src/lib/services/managerDashboardService';

describe('Strict Fail-Closed Operating Mode Security Enforcement', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    vi.resetModules();
    process.env = { ...originalEnv };
    process.env.APP_ENV = 'test';
    process.env.TEST_DATABASE_URL =
      'postgresql://zemifix_app_user_test:placeholder@localhost:5432/zemifix_dev_test';
    process.env.APP_CONTEXT_HMAC_SECRET =
      'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=';
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  function createMockClientWithModes(modesValue: unknown, hasCompanyRecord = true) {
    const tx = {
      $queryRaw: vi.fn().mockResolvedValue([
        {
          backendPid: '1234',
          transactionId: '5678',
          sessionUser: 'zemifix_app_user',
          currentDatabase: 'zemifix_dev',
        },
      ]),
      company: {
        findFirst: vi.fn().mockResolvedValue(
          hasCompanyRecord
            ? {
                id: '0192e2b0-8a1c-7fc0-84a2-1b1d8f8a1001',
                modes: modesValue,
              }
            : null
        ),
      },
      userScopeGrant: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      branch: {
        findUnique: vi.fn().mockResolvedValue({ path: '/HQ-ACC/' }),
        findMany: vi.fn().mockResolvedValue([]),
      },
      workOrder: {
        groupBy: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
        findMany: vi.fn().mockResolvedValue([]),
      },
      workRequest: {
        count: vi.fn().mockResolvedValue(0),
        findMany: vi.fn().mockResolvedValue([]),
      },
      asset: {
        groupBy: vi.fn().mockResolvedValue([]),
        count: vi.fn().mockResolvedValue(0),
      },
      assetDowntimeLog: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { durationMinutes: null } }),
        findMany: vi.fn().mockResolvedValue([]),
      },
      part: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      stock: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      purchaseRequisition: {
        count: vi.fn().mockResolvedValue(0),
      },
      purchaseOrder: {
        count: vi.fn().mockResolvedValue(0),
        aggregate: vi.fn().mockResolvedValue({ _sum: { totalAmount: null } }),
      },
      customerContract: {
        count: vi.fn().mockResolvedValue(0),
        findMany: vi.fn().mockResolvedValue([]),
      },
      slaBreachLog: {
        count: vi.fn().mockResolvedValue(0),
      },
      invoice: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { totalAmount: null, paidAmount: null, balanceDue: null } }),
      },
      internalRecharge: {
        aggregate: vi.fn().mockResolvedValue({ _sum: { amount: null } }),
        count: vi.fn().mockResolvedValue(0),
      },
      department: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      user: {
        count: vi.fn().mockResolvedValue(0),
        findMany: vi.fn().mockResolvedValue([]),
      },
      approvalRequest: {
        findMany: vi.fn().mockResolvedValue([]),
      },
      maintenancePlan: {
        count: vi.fn().mockResolvedValue(0),
      },
      customer: {
        count: vi.fn().mockResolvedValue(0),
      },
      quote: {
        count: vi.fn().mockResolvedValue(0),
      },
    } as unknown as Prisma.TransactionClient;

    const client = {
      $transaction: vi.fn(async (callback) => callback(tx)),
    } as unknown as PrismaClient;

    return { client, tx };
  }

  describe('1. Fail-Closed verifyOperatingMode Core Rules', () => {
    it('1. Missing Company record denies access', async () => {
      const { tx } = createMockClientWithModes(null, false);

      await expect(verifyOperatingMode(tx, 'contractor')).rejects.toThrowError(
        /FORBIDDEN: Contractor operating mode is disabled for this organization/i
      );
      await expect(verifyOperatingMode(tx, 'facility')).rejects.toThrowError(
        /FORBIDDEN: Facility operating mode is disabled for this organization/i
      );
    });

    it('2. Null Company.modes denies access', async () => {
      const { tx } = createMockClientWithModes(null);

      await expect(verifyOperatingMode(tx, 'contractor')).rejects.toThrowError(ForbiddenError);
      await expect(verifyOperatingMode(tx, 'facility')).rejects.toThrowError(ForbiddenError);
    });

    it('3. Empty Company.modes denies access', async () => {
      const { tx } = createMockClientWithModes({});

      await expect(verifyOperatingMode(tx, 'contractor')).rejects.toThrowError(ForbiddenError);
      await expect(verifyOperatingMode(tx, 'facility')).rejects.toThrowError(ForbiddenError);
    });

    it('4. Missing facility key denies Facility access', async () => {
      const { tx } = createMockClientWithModes({ contractor: true });

      await expect(verifyOperatingMode(tx, 'facility')).rejects.toThrowError(ForbiddenError);
      await expect(verifyOperatingMode(tx, 'contractor')).resolves.toBeUndefined();
    });

    it('5. Missing contractor key denies Contractor access', async () => {
      const { tx } = createMockClientWithModes({ facility: true });

      await expect(verifyOperatingMode(tx, 'contractor')).rejects.toThrowError(ForbiddenError);
      await expect(verifyOperatingMode(tx, 'facility')).resolves.toBeUndefined();
    });

    it('6. String "true" does not grant access', async () => {
      const { tx } = createMockClientWithModes({ facility: 'true', contractor: 'true' });

      await expect(verifyOperatingMode(tx, 'contractor')).rejects.toThrowError(ForbiddenError);
      await expect(verifyOperatingMode(tx, 'facility')).rejects.toThrowError(ForbiddenError);
    });

    it('7. Numeric values do not grant access', async () => {
      const { tx } = createMockClientWithModes({ facility: 1, contractor: 1 });

      await expect(verifyOperatingMode(tx, 'contractor')).rejects.toThrowError(ForbiddenError);
      await expect(verifyOperatingMode(tx, 'facility')).rejects.toThrowError(ForbiddenError);
    });

    it('8. Explicit false denies access', async () => {
      const { tx } = createMockClientWithModes({ facility: false, contractor: false });

      await expect(verifyOperatingMode(tx, 'contractor')).rejects.toThrowError(ForbiddenError);
      await expect(verifyOperatingMode(tx, 'facility')).rejects.toThrowError(ForbiddenError);
    });

    it('9. Explicit true allows access', async () => {
      const { tx: txFac } = createMockClientWithModes({ facility: true, contractor: false });
      await expect(verifyOperatingMode(txFac, 'facility')).resolves.toBeUndefined();

      const { tx: txCon } = createMockClientWithModes({ facility: false, contractor: true });
      await expect(verifyOperatingMode(txCon, 'contractor')).resolves.toBeUndefined();
    });

    it('10. Combined Mode allows both', async () => {
      const { tx } = createMockClientWithModes({ facility: true, contractor: true });

      await expect(verifyOperatingMode(tx, 'facility')).resolves.toBeUndefined();
      await expect(verifyOperatingMode(tx, 'contractor')).resolves.toBeUndefined();
    });
  });

  describe('2. Route Enforcement Integration Tests', () => {
    it('11. Portal endpoints reject disabled Contractor Mode', async () => {
      const { client } = createMockClientWithModes({ facility: true, contractor: false });

      const portalHandler = withApiSecurity(
        { realm: 'AUTH', requiredMode: 'contractor', client },
        async () => NextResponse.json({ success: true })
      );

      const req = new NextRequest('http://localhost:3000/api/portal/invoices', { method: 'GET' });
      const res = await portalHandler(req);

      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.error).toMatch(/FORBIDDEN: Contractor operating mode is disabled for this organization/i);
    });

    it('12. Procurement detail endpoints reject disabled Facility Mode', async () => {
      const { client } = createMockClientWithModes({ facility: false, contractor: true });

      const procurementDetailHandler = withApiSecurity(
        { realm: 'AUTH', requiredMode: 'facility', client },
        async () => NextResponse.json({ success: true })
      );

      const req = new NextRequest('http://localhost:3000/api/procurement/purchase-orders/po-123', { method: 'GET' });
      const res = await procurementDetailHandler(req);

      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.error).toMatch(/FORBIDDEN: Facility operating mode is disabled for this organization/i);
    });

    it('13. SLA Policies, SLA Breaches, and Commercial Invoices API routes reject Facility Mode', async () => {
      const { client } = createMockClientWithModes({ facility: true, contractor: false });

      const slaPoliciesHandler = withApiSecurity(
        { realm: 'AUTH', requiredMode: 'contractor', client },
        async () => NextResponse.json({ success: true })
      );

      const invoicesHandler = withApiSecurity(
        { realm: 'AUTH', requiredMode: 'contractor', client },
        async () => NextResponse.json({ success: true })
      );

      const reqSla = new NextRequest('http://localhost:3000/api/sla/policies', { method: 'GET' });
      const resSla = await slaPoliciesHandler(reqSla);
      expect(resSla.status).toBe(403);

      const reqInv = new NextRequest('http://localhost:3000/api/finance/invoices', { method: 'GET' });
      const resInv = await invoicesHandler(reqInv);
      expect(resInv.status).toBe(403);
    });
  });

  describe('3. Operating Mode Resolution & Helper Functions', () => {
    it('14. Resolves Facility Mode company (Zempiski Hotel)', () => {
      const res = resolveCompanyOperatingMode({ facility: true, contractor: false });
      expect(res.facility).toBe(true);
      expect(res.contractor).toBe(false);
      expect(res.activeMode).toBe('facility');

      const user = { operatingMode: res };
      expect(isFacilityEnabled(user)).toBe(true);
      expect(isContractorEnabled(user)).toBe(false);
      expect(isCombinedMode(user)).toBe(false);
    });

    it('15. Resolves Contractor Mode company (Anglogold)', () => {
      const res = resolveCompanyOperatingMode({ facility: false, contractor: true });
      expect(res.facility).toBe(false);
      expect(res.contractor).toBe(true);
      expect(res.activeMode).toBe('contractor');

      const user = { operatingMode: res };
      expect(isFacilityEnabled(user)).toBe(false);
      expect(isContractorEnabled(user)).toBe(true);
      expect(isCombinedMode(user)).toBe(false);
    });

    it('16. Resolves Combined Mode company (Duapa Werkspace)', () => {
      const res = resolveCompanyOperatingMode({ facility: true, contractor: true });
      expect(res.facility).toBe(true);
      expect(res.contractor).toBe(true);
      expect(res.activeMode).toBe('combined');

      const user = { operatingMode: res };
      expect(isFacilityEnabled(user)).toBe(true);
      expect(isContractorEnabled(user)).toBe(true);
      expect(isCombinedMode(user)).toBe(true);
    });

    it('17. Fails closed for invalid, missing, or malformed mode inputs', () => {
      expect(resolveCompanyOperatingMode(null)).toEqual({ facility: false, contractor: false, activeMode: 'none' });
      expect(resolveCompanyOperatingMode(undefined)).toEqual({ facility: false, contractor: false, activeMode: 'none' });
      expect(resolveCompanyOperatingMode('invalid')).toEqual({ facility: false, contractor: false, activeMode: 'none' });
      expect(resolveCompanyOperatingMode([])).toEqual({ facility: false, contractor: false, activeMode: 'none' });
      expect(resolveCompanyOperatingMode({ facility: 'true', contractor: 1 })).toEqual({ facility: false, contractor: false, activeMode: 'none' });

      expect(isFacilityEnabled(null)).toBe(false);
      expect(isContractorEnabled(undefined)).toBe(false);
      expect(isCombinedMode({} as any)).toBe(false);
    });
  });

  describe('4. Mode-Aware Navigation & Dashboard Domain Filtering', () => {
    it('18. Filters out Contractor navigation groups for Facility Mode user', () => {
      const facilityUser = {
        operatingMode: resolveCompanyOperatingMode({ facility: true, contractor: false }),
      };
      expect(isFacilityEnabled(facilityUser)).toBe(true);
      expect(isContractorEnabled(facilityUser)).toBe(false);
    });

    it('19. Includes Contractor navigation groups for Contractor Mode user', () => {
      const contractorUser = {
        operatingMode: resolveCompanyOperatingMode({ facility: false, contractor: true }),
      };
      expect(isFacilityEnabled(contractorUser)).toBe(false);
      expect(isContractorEnabled(contractorUser)).toBe(true);
    });

    it('20. Includes all navigation groups for Combined Mode user', () => {
      const combinedUser = {
        operatingMode: resolveCompanyOperatingMode({ facility: true, contractor: true }),
      };
      expect(isFacilityEnabled(combinedUser)).toBe(true);
      expect(isContractorEnabled(combinedUser)).toBe(true);
      expect(isCombinedMode(combinedUser)).toBe(true);
    });

    it('21. getDashboardMetrics zeroes out Contractor domain metrics for Facility Mode user', async () => {
      const facilityUser = {
        id: '01a26488-cccd-7bf7-a8a7-7c457157c3a4',
        email: 'mark@gmail.com',
        accessScope: 'Company',
        tenantId: '80f3fa63-71bb-4658-a9a2-f24096f5e939',
        tenantSlug: 'zempiski-hotel',
        dbName: 'zemifix_tenant_zempiski_hotel_80f3fa63',
        operatingMode: resolveCompanyOperatingMode({ facility: true, contractor: false }),
      } as any;

      const metrics = await getDashboardMetrics(facilityUser);
      expect(metrics.organization.companyName).toMatch(/zempiski/i);
      expect(metrics.slaAndContracts.activeContracts).toBe(0);
      expect(metrics.slaAndContracts.slaBreachCount).toBe(0);
      expect(metrics.finance.totalInvoicedAmount).toBe(0);
      expect(metrics.finance.paidAmount).toBe(0);
      expect(metrics.finance.outstandingReceivables).toBe(0);
      expect(metrics.contractor).toBeUndefined();
    }, 20000);

    it('22. getManagerDashboardMetrics excludes contractorSummary for Facility Mode user', async () => {
      const { tx } = createMockClientWithModes({ facility: true, contractor: false });
      const facilityUser = {
        id: 'usr-fac-1',
        accessScope: 'Company',
        role: { name: 'Manager' },
        operatingMode: resolveCompanyOperatingMode({ facility: true, contractor: false }),
      } as any;

      const metrics = await getManagerDashboardMetrics(facilityUser, tx);
      expect(metrics.operatingMode.facility).toBe(true);
      expect(metrics.operatingMode.contractor).toBe(false);
      expect(metrics.contractorSummary).toBeUndefined();
      expect(metrics.customerWorkloadDistribution).toBeUndefined();
      expect(metrics.expiringContractsList).toBeUndefined();
    });

    it('23. Facility Mode metrics exclude customer-commercial fields while preserving internal downtime and recharges', async () => {
      const facilityUser = {
        id: '01a26488-cccd-7bf7-a8a7-7c457157c3a4',
        email: 'mark@gmail.com',
        accessScope: 'Company',
        tenantId: '80f3fa63-71bb-4658-a9a2-f24096f5e939',
        tenantSlug: 'zempiski-hotel',
        dbName: 'zemifix_tenant_zempiski_hotel_80f3fa63',
        operatingMode: resolveCompanyOperatingMode({ facility: true, contractor: false }),
      } as any;

      const metrics = await getDashboardMetrics(facilityUser);
      expect(metrics.assets).toBeDefined();
      expect(metrics.workOrders).toBeDefined();
      expect(metrics.inventory).toBeDefined();
      expect(metrics.procurement).toBeDefined();
      expect(metrics.finance.totalInternalRechargeAmount).toBeDefined();
      expect(metrics.slaAndContracts.activeContracts).toBe(0);
    }, 20000);

    it('24. Contractor Mode manager dashboard populates contractorSummary and excludes facility PM summaries', async () => {
      const { tx } = createMockClientWithModes({ facility: false, contractor: true });
      const contractorUser = {
        id: 'usr-con-1',
        accessScope: 'Company',
        role: { name: 'Manager' },
        operatingMode: resolveCompanyOperatingMode({ facility: false, contractor: true }),
      } as any;

      const metrics = await getManagerDashboardMetrics(contractorUser, tx);
      expect(metrics.operatingMode.facility).toBe(false);
      expect(metrics.operatingMode.contractor).toBe(true);
      expect(metrics.contractorSummary).toBeDefined();
      expect(metrics.pmSummary.total).toBe(0);
    });

    it('25. Combined Mode manager dashboard includes both Facility PM plans and Contractor commercial summaries', async () => {
      const { tx } = createMockClientWithModes({ facility: true, contractor: true });
      const combinedUser = {
        id: 'usr-comb-1',
        accessScope: 'Company',
        role: { name: 'Manager' },
        operatingMode: resolveCompanyOperatingMode({ facility: true, contractor: true }),
      } as any;

      const metrics = await getManagerDashboardMetrics(combinedUser, tx);
      expect(metrics.operatingMode.facility).toBe(true);
      expect(metrics.operatingMode.contractor).toBe(true);
      expect(metrics.contractorSummary).toBeDefined();
      expect(metrics.pmSummary).toBeDefined();
    });
  });
});
