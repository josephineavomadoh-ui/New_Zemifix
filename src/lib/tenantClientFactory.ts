import { PrismaClient } from '@prisma/client';
import { platformPrisma } from './platformPrisma';
import { decryptSecret } from './platformEncryption';

// Module-level connection pool cache for tenant Prisma clients
const tenantClientCache = new Map<string, PrismaClient>();

export interface TenantContextInput {
  tenantId?: string;
  tenantSlug?: string;
  dbName?: string;
}

/**
 * Validates tenant claims against the authoritative platform registry in zemifix_platform_dev
 * and returns a cached, dedicated PrismaClient instance for the tenant's database.
 * Supports resolution with tenantId alone or with tenantId + dbName + tenantSlug.
 * Fails closed if tenant claims are invalid, mismatched, or if the tenant/deployment is inactive.
 */
export async function resolveTenantPrismaClient(
  input: TenantContextInput
): Promise<PrismaClient | null> {
  const { tenantId, tenantSlug, dbName } = input;

  // Initial Guard: Require tenantId
  if (!tenantId) {
    return null;
  }

  // 1. Authoritative Platform Registry Validation in zemifix_platform_dev
  const tenant = await platformPrisma.tenant.findUnique({
    where: { id: tenantId },
    include: { deployment: true },
  });

  if (
    !tenant ||
    tenant.status !== 'ACTIVE' ||
    !tenant.deployment ||
    tenant.deployment.status !== 'ACTIVE' ||
    !tenant.deployment.dbName
  ) {
    // Fail closed: Missing, inactive, or unverified tenant claims
    return null;
  }

  // Validate tenantSlug if supplied
  if (tenantSlug && tenant.slug !== tenantSlug) {
    return null;
  }

  // Security check: If dbName is supplied, verify it matches registered dbName
  if (dbName && tenant.deployment.dbName !== dbName) {
    return null;
  }

  const effectiveDbName = dbName || tenant.deployment.dbName;

  // Check connection pool cache AFTER platform registry validation
  const existingClient = tenantClientCache.get(effectiveDbName);
  if (existingClient) {
    return existingClient;
  }

  // 2. Resolve Connection URL for Tenant Database
  let connectionUrl: string;
  if (tenant.deployment.dbUrlEncrypted) {
    try {
      connectionUrl = decryptSecret(tenant.deployment.dbUrlEncrypted);
    } catch {
      const rawAdminUrl =
        process.env.PROVISIONER_DATABASE_URL ||
        'postgresql://postgres:javvy@localhost:5432/postgres';
      const urlObj = new URL(rawAdminUrl);
      urlObj.pathname = `/${effectiveDbName}`;
      urlObj.search = '?schema=public';
      connectionUrl = urlObj.toString();
    }
  } else {
    const rawAdminUrl =
      process.env.PROVISIONER_DATABASE_URL ||
      'postgresql://postgres:javvy@localhost:5432/postgres';
    const urlObj = new URL(rawAdminUrl);
    urlObj.pathname = `/${effectiveDbName}`;
    urlObj.search = '?schema=public';
    connectionUrl = urlObj.toString();
  }

  // 3. Instantiate and Cache Dedicated PrismaClient
  const client = new PrismaClient({
    datasources: {
      db: { url: connectionUrl },
    },
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

  tenantClientCache.set(effectiveDbName, client);
  return client;
}

/**
 * Returns a cached tenant client without database validation (for internal service calls with validated dbName).
 */
export function getCachedTenantPrismaClient(dbName: string): PrismaClient {
  const cached = tenantClientCache.get(dbName);
  if (cached) return cached;

  const rawAdminUrl =
    process.env.PROVISIONER_DATABASE_URL ||
    'postgresql://postgres:javvy@localhost:5432/postgres';
  const urlObj = new URL(rawAdminUrl);
  urlObj.pathname = `/${dbName}`;
  urlObj.search = '?schema=public';

  const client = new PrismaClient({
    datasources: {
      db: { url: urlObj.toString() },
    },
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

  tenantClientCache.set(dbName, client);
  return client;
}
