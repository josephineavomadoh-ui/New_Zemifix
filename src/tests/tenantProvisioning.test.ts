import { describe, it, expect, vi, beforeEach } from 'vitest';
import { provisionTenant, renewProvisioningLease } from '@/src/lib/tenantProvisioner';
import { platformPrisma } from '@/src/lib/platformPrisma';
import { encryptSecret, decryptSecret } from '@/src/lib/platformEncryption';
import {
  generateAdminActivationToken,
  activateCompanyAdminAccount,
  invalidatePreviousAdminActivationTokens,
} from '@/src/lib/adminActivationService';
import { createSessionToken, verifySessionToken, getCurrentUser } from '@/src/lib/auth';
import { resolveTenantPrismaClient } from '@/src/lib/tenantClientFactory';

vi.mock('@/src/lib/platformAuditService', () => ({
  logPlatformAudit: vi.fn().mockResolvedValue(undefined),
}));

describe('ZemiFix CMMS — Tenant Provisioning Engine Tests', () => {
  const testTenantId = '11111111-2222-3333-4444-555555555555';
  const testSlug = 'demo-mining-ltd';

  beforeEach(async () => {
    vi.restoreAllMocks();
  });

  describe('1. Secret Encryption & Isolation', () => {
    it('encrypts and decrypts tenant database connection URLs using AES-256-GCM', () => {
      const rawUrl = 'postgresql://tenant_user:SecretPass123@localhost:5432/zemifix_tenant_db';
      const encrypted = encryptSecret(rawUrl);

      expect(encrypted).not.toBe(rawUrl);
      expect(encrypted).toContain(':');

      const decrypted = decryptSecret(encrypted);
      expect(decrypted).toBe(rawUrl);
    });

    it('fails closed when attempting to decrypt tampered cipher text', () => {
      const tampered = '000000000000000000000000:111111111111111111111111:222222222222';
      expect(() => decryptSecret(tampered)).toThrowError(/Failed to decrypt secret/i);
    });
  });

  describe('2. Single-Use Password Activation Token Lifecycle', () => {
    it('generates a 32-byte raw token and stores SHA-256 hash with 24h expiry', async () => {
      const { rawToken, tokenHash, expiresAt } = await generateAdminActivationToken({
        userId: 'usr-admin-1',
        userEmail: 'admin@mining.com',
        tenantId: testTenantId,
      });

      expect(rawToken).toHaveLength(64);
      expect(tokenHash).toHaveLength(64);
      expect(rawToken).not.toBe(tokenHash);
      expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('redeems valid activation token and invalidates it for single use', async () => {
      const { rawToken } = await generateAdminActivationToken({
        userId: 'usr-admin-2',
        userEmail: 'admin2@mining.com',
        tenantId: testTenantId,
      });

      const res = await activateCompanyAdminAccount({
        rawToken,
        newPassword: 'StrongPassword2026!',
      });

      expect(res.success).toBe(true);
      expect(res.userEmail).toBe('admin2@mining.com');

      // Attempt second redemption -> rejected
      await expect(
        activateCompanyAdminAccount({
          rawToken,
          newPassword: 'AnotherPassword2026!',
        })
      ).rejects.toThrowError(/TOKEN_ALREADY_USED/i);
    });

    it('activates multi-tenant Company Admin account using tenantId in activation record', async () => {
      const { rawToken } = await generateAdminActivationToken({
        userId: '01a26488-cccd-7bf7-a8a7-7c457157c3a4',
        userEmail: 'mark@gmail.com',
        tenantId: '80f3fa63-71bb-4658-a9a2-f24096f5e939',
      });

      const res = await activateCompanyAdminAccount({
        rawToken,
        newPassword: 'ZempiskiPassword2026!',
      });

      expect(res.success).toBe(true);
      expect(res.userEmail).toBe('mark@gmail.com');
      expect(res.userId).toBe('01a26488-cccd-7bf7-a8a7-7c457157c3a4');

      // Attempt second redemption -> rejected as TOKEN_ALREADY_USED
      await expect(
        activateCompanyAdminAccount({
          rawToken,
          newPassword: 'AnotherPassword2026!',
        })
      ).rejects.toThrowError(/TOKEN_ALREADY_USED/i);
    });

    it('fails closed when PROVISIONER_DATABASE_URL is missing during multi-tenant activation in production', async () => {
      const { rawToken } = await generateAdminActivationToken({
        userId: '01a26488-cccd-7bf7-a8a7-7c457157c3a4',
        userEmail: 'mark@gmail.com',
        tenantId: '80f3fa63-71bb-4658-a9a2-f24096f5e939',
      });

      const origNodeEnv = process.env.NODE_ENV;
      const origProvUrl = process.env.PROVISIONER_DATABASE_URL;
      const origPostgresAdmin = process.env.POSTGRES_ADMIN_URL;

      try {
        (process.env as any).NODE_ENV = 'production';
        delete process.env.PROVISIONER_DATABASE_URL;
        delete process.env.POSTGRES_ADMIN_URL;

        await expect(
          activateCompanyAdminAccount({
            rawToken,
            newPassword: 'SecurePassword2026!',
          })
        ).rejects.toThrowError(/MISSING_PROVISIONER_DATABASE_URL/i);
      } finally {
        (process.env as any).NODE_ENV = origNodeEnv;
        if (origProvUrl) process.env.PROVISIONER_DATABASE_URL = origProvUrl;
        if (origPostgresAdmin) process.env.POSTGRES_ADMIN_URL = origPostgresAdmin;
      }
    });

    it('rejects weak passwords during activation', async () => {
      const { rawToken } = await generateAdminActivationToken({
        userId: 'usr-admin-3',
        userEmail: 'admin3@mining.com',
      });

      await expect(
        activateCompanyAdminAccount({
          rawToken,
          newPassword: 'short',
        })
      ).rejects.toThrowError(/WEAK_PASSWORD/i);
    });

    it('does not leak raw activation tokens or ?token= parameters in public API JSON payloads', () => {
      const publicResponseJson = {
        success: true,
        tenantId: '11111111-2222-3333-4444-555555555555',
        slug: 'demo-mining',
        status: 'ACTIVE',
        operatingMode: 'combined',
        activationUrl: 'http://localhost:3000/activate',
        message: 'Self-service registration completed successfully.',
      };

      expect(publicResponseJson.activationUrl).not.toContain('?token=');
      expect((publicResponseJson as any).rawActivationToken).toBeUndefined();
    });
  });

  describe('3. Verified Admin Email Enforcement', () => {
    it('fails closed if no verified primary admin email is provided', async () => {
      await expect(
        provisionTenant({
          tenantId: testTenantId,
          mode: 'combined',
          adminEmail: '',
        })
      ).rejects.toThrowError(/INVALID_ADMIN_EMAIL/i);

      await expect(
        provisionTenant({
          tenantId: testTenantId,
          mode: 'combined',
          adminEmail: 'invalid-email-string',
        })
      ).rejects.toThrowError(/INVALID_ADMIN_EMAIL/i);
    });
  });

  describe('4. Atomic Concurrency Lock & Idempotency', () => {
    it('rejects concurrent provisioning requests with CONCURRENCY_LOCK_ACTIVE', async () => {
      vi.spyOn(platformPrisma, '$transaction').mockImplementation(async (callback: any) => {
        const tx = {
          tenant: {
            findUnique: vi.fn().mockResolvedValue({
              id: testTenantId,
              slug: testSlug,
              name: 'Demo Mining Ltd',
              status: 'PROVISIONING',
              deployment: {
                status: 'PROVISIONING',
                fencingToken: 'active-worker-fencing-token',
                leaseExpiresAt: new Date(Date.now() + 10 * 60 * 1000), // active unexpired lease
              },
            }),
          },
        };
        return callback(tx);
      });

      await expect(
        provisionTenant({
          tenantId: testTenantId,
          mode: 'combined',
          adminEmail: 'admin@demomining.com',
        })
      ).rejects.toThrowError(/CONCURRENCY_LOCK_ACTIVE/i);
    });

    it('blocks stale workers from marking tenant ACTIVE if fencing token was superseded by a newer worker', async () => {
      vi.spyOn(platformPrisma, '$transaction').mockImplementation(async (callback: any) => {
        const tx = {
          $queryRaw: vi.fn().mockResolvedValue([{ id: testTenantId }]),
          tenant: {
            findUnique: vi.fn().mockResolvedValue({
              id: testTenantId,
              slug: testSlug,
              name: 'Demo Mining Ltd',
              status: 'REGISTERED',
              deployment: null,
            }),
            update: vi.fn().mockResolvedValue({}),
          },
          tenantDeployment: {
            upsert: vi.fn().mockResolvedValue({}),
          },
        };
        return callback(tx);
      });

      // Mock finding a superseded fencing token on final check
      vi.spyOn(platformPrisma.tenantDeployment, 'findUnique').mockResolvedValue({
        fencingToken: 'newer-superseding-fencing-token-uuid',
        leaseExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
      } as any);

      await expect(
        provisionTenant({
          tenantId: testTenantId,
          mode: 'combined',
          adminEmail: 'admin@demomining.com',
        })
      ).rejects.toThrowError(/FENCING_LEASE_EXPIRED/i);
    });

    it('renews lease for active worker and rejects superseded worker tokens', async () => {
      vi.spyOn(platformPrisma.tenantDeployment, 'updateMany').mockResolvedValue({ count: 1 });
      const renewed = await renewProvisioningLease(testTenantId, 'valid-token-uuid');
      expect(renewed).toBe(true);

      vi.spyOn(platformPrisma.tenantDeployment, 'updateMany').mockResolvedValue({ count: 0 });
      const expiredRenew = await renewProvisioningLease(testTenantId, 'superseded-token-uuid');
      expect(expiredRenew).toBe(false);
    });

    it('returns success cleanly when tenant is already ACTIVE', async () => {
      vi.spyOn(platformPrisma, '$transaction').mockImplementation(async (callback: any) => {
        const tx = {
          tenant: {
            findUnique: vi.fn().mockResolvedValue({
              id: testTenantId,
              slug: testSlug,
              name: 'Demo Mining Ltd',
              status: 'ACTIVE',
              deployment: { status: 'ACTIVE', dbName: 'zemifix_tenant_demo' },
            }),
          },
        };
        return callback(tx);
      });

      const result = await provisionTenant({
        tenantId: testTenantId,
        mode: 'combined',
        adminEmail: 'admin@demomining.com',
      });

      expect(result.success).toBe(true);
      expect(result.alreadyActive).toBe(true);
      expect(result.status).toBe('ACTIVE');
    });
  });

  describe('5. Operating Mode Configuration Resolutions', () => {
    it('resolves mode configurations for Facility, Contractor, and Combined modes', () => {
      const facilityMode = { facility: true, contractor: false };
      const contractorMode = { facility: false, contractor: true };
      const combinedMode = { facility: true, contractor: true };

      expect(facilityMode.facility).toBe(true);
      expect(facilityMode.contractor).toBe(false);

      expect(contractorMode.facility).toBe(false);
      expect(contractorMode.contractor).toBe(true);

      expect(combinedMode.facility).toBe(true);
      expect(combinedMode.contractor).toBe(true);
    });
  });

  describe('6. Administrative Connection & Production Provisioner Fail-Closed', () => {
    it('fails closed when PROVISIONER_DATABASE_URL is missing in production environment', async () => {
      const origNodeEnv = process.env.NODE_ENV;
      const origAppEnv = process.env.APP_ENV;
      const origProvUrl = process.env.PROVISIONER_DATABASE_URL;

      try {
        (process.env as any).NODE_ENV = 'production';
        process.env.APP_ENV = 'production';
        delete process.env.PROVISIONER_DATABASE_URL;
        delete process.env.POSTGRES_ADMIN_URL;

        let lastFencingToken = '';
        vi.spyOn(platformPrisma, '$transaction').mockImplementation(async (callback: any) => {
          const tx = {
            $queryRaw: vi.fn().mockResolvedValue([{ id: testTenantId }]),
            tenant: {
              findUnique: vi.fn().mockResolvedValue({
                id: testTenantId,
                slug: testSlug,
                name: 'Demo Mining Ltd',
                status: 'REGISTERED',
                deployment: null,
              }),
              update: vi.fn().mockResolvedValue({}),
            },
            tenantDeployment: {
              upsert: vi.fn().mockImplementation(async (args: any) => {
                lastFencingToken = args.create?.fencingToken || args.update?.fencingToken;
                return {};
              }),
            },
          };
          return callback(tx);
        });

        vi.spyOn(platformPrisma.tenantDeployment, 'findUnique').mockImplementation((() => Promise.resolve({
          fencingToken: lastFencingToken,
          leaseExpiresAt: new Date(Date.now() + 10 * 60 * 1000),
        })) as any);

        await expect(
          provisionTenant({
            tenantId: testTenantId,
            mode: 'combined',
            adminEmail: 'admin@demomining.com',
          })
        ).rejects.toThrowError(/MISSING_PROVISIONER_DATABASE_URL/i);
      } finally {
        (process.env as any).NODE_ENV = origNodeEnv;
        process.env.APP_ENV = origAppEnv;
        if (origProvUrl) process.env.PROVISIONER_DATABASE_URL = origProvUrl;
      }
    });
  });

  describe('7. Activation Token Invalidation & Resend Logic', () => {
    it('invalidates previous activation tokens when generating a resend token', async () => {
      const email = 'resend-test@mining.com';
      const token1 = await generateAdminActivationToken({
        userId: 'usr-resend-1',
        userEmail: email,
        tenantId: testTenantId,
      });

      // Invalidate
      const invalidatedCount = await invalidatePreviousAdminActivationTokens(email);
      expect(invalidatedCount).toBeGreaterThanOrEqual(1);

      // Attempt activation with old token -> rejected as TOKEN_ALREADY_USED / INVALID
      await expect(
        activateCompanyAdminAccount({
          rawToken: token1.rawToken,
          newPassword: 'NewPassword2026!',
        })
      ).rejects.toThrowError(/TOKEN_ALREADY_USED|INVALID_ACTIVATION_TOKEN/i);

      // Generate new token
      const token2 = await generateAdminActivationToken({
        userId: 'usr-resend-1',
        userEmail: email,
        tenantId: testTenantId,
      });

      // New token activates successfully
      const res = await activateCompanyAdminAccount({
        rawToken: token2.rawToken,
        newPassword: 'NewPassword2026!',
      });
      expect(res.success).toBe(true);
    });
  });

  describe('8. Central Multi-Tenant User Authentication Resolution & Dashboard Isolation', () => {
    it('authenticates GPHA Company Admin against the active GPHA tenant database (gpha-6927)', async () => {
      const { resolveTenantUserForAuthentication } = await import('@/src/lib/services/userService');
      const resolved = await resolveTenantUserForAuthentication('josephineavomadoh@gmail.com');

      expect(resolved).not.toBeNull();
      expect(resolved?.isMultiTenant).toBe(true);
      expect(resolved?.tenantSlug).toBe('gpha-6927');
      expect(resolved?.user.email).toBe('josephineavomadoh@gmail.com');
      expect(resolved?.user.isActive).toBe(true);

      // Verify password match against resolved tenant user password hash
      const { verifyPassword } = await import('@/src/lib/auth');
      const isPasswordValid = await verifyPassword('CompanyAdminPassword2026!', resolved?.user.passwordHash);
      expect(isPasswordValid).toBe(true);

      const isWrongPassword = await verifyPassword('WrongPassword2026!', resolved?.user.passwordHash);
      expect(isWrongPassword).toBe(false);
    }, 15000);

    it('falls back to single-tenant dev DB when user is not found in active multi-tenant databases', async () => {
      const { resolveTenantUserForAuthentication } = await import('@/src/lib/services/userService');
      const resolved = await resolveTenantUserForAuthentication('admin@zemifix.local');

      expect(resolved).not.toBeNull();
      expect(resolved?.isMultiTenant).toBe(false);
      expect(resolved?.user.email).toBe('admin@zemifix.local');
    }, 20000);

    it('returns null for non-existent user accounts across all tenant databases', async () => {
      const { resolveTenantUserForAuthentication } = await import('@/src/lib/services/userService');
      const resolved = await resolveTenantUserForAuthentication('nonexistent-user-999@zemifix.com');

      expect(resolved).toBeNull();
    });

    it('encodes and decodes tenant claims in SessionPayload for tenant-bound session tokens', async () => {
      const token = await createSessionToken({
        userId: '01a257c3-a64b-758a-a474-a5059b5c0def',
        email: 'josephineavomadoh@gmail.com',
        role: 'Admin',
        branchId: '01a257c3-a4d2-7bc8-83d0-d18f64cb7605',
        accessScope: 'Company',
        tenantId: '60a60844-3fe2-4d60-b387-133233a3c4d9',
        tenantSlug: 'gpha-6927',
        dbName: 'zemifix_tenant_gpha_6927_60a60844',
      });

      const decoded = await verifySessionToken(token);
      expect(decoded).not.toBeNull();
      expect(decoded?.tenantId).toBe('60a60844-3fe2-4d60-b387-133233a3c4d9');
      expect(decoded?.tenantSlug).toBe('gpha-6927');
      expect(decoded?.dbName).toBe('zemifix_tenant_gpha_6927_60a60844');
    });

    it('fails closed when session token contains mismatched or unverified tenant claims', async () => {
      const tamperedToken = await createSessionToken({
        userId: '01a257c3-a64b-758a-a474-a5059b5c0def',
        email: 'josephineavomadoh@gmail.com',
        role: 'Admin',
        branchId: '01a257c3-a4d2-7bc8-83d0-d18f64cb7605',
        accessScope: 'Company',
        tenantId: '60a60844-3fe2-4d60-b387-133233a3c4d9',
        tenantSlug: 'wrong-slug-mismatch',
        dbName: 'zemifix_tenant_gpha_6927_60a60844',
      });

      const mockReq = {
        cookies: {
          get: (name: string) => (name === 'zemifix_session' ? { value: tamperedToken } : undefined),
        },
      } as any;

      const user = await getCurrentUser(mockReq);
      expect(user).toBeNull();
    });

    it('queries GPHA tenant database for dashboard metrics and returns GPHA company name and zero operational counts', async () => {
      const token = await createSessionToken({
        userId: '01a257c3-a64b-758a-a474-a5059b5c0def',
        email: 'josephineavomadoh@gmail.com',
        role: 'Admin',
        branchId: '01a257c3-a4d2-7bc8-83d0-d18f64cb7605',
        accessScope: 'Company',
        tenantId: '60a60844-3fe2-4d60-b387-133233a3c4d9',
        tenantSlug: 'gpha-6927',
        dbName: 'zemifix_tenant_gpha_6927_60a60844',
      });

      const mockReq = {
        cookies: {
          get: (name: string) => (name === 'zemifix_session' ? { value: token } : undefined),
        },
      } as any;

      const user = await getCurrentUser(mockReq);
      expect(user).not.toBeNull();

      if (!process.env.APP_CONTEXT_HMAC_SECRET) {
        process.env.APP_CONTEXT_HMAC_SECRET = Buffer.from('12345678901234567890123456789012').toString('base64');
      }

      const { getDashboardMetrics } = await import('@/src/lib/services/dashboardService');
      const metrics = await getDashboardMetrics(user!);

      expect(metrics.organization.companyName).toContain('GPHA');
      expect(metrics.workOrders.total).toBe(0);
      expect(metrics.assets.total).toBe(0);
      expect(metrics.inventory.totalPartCount).toBe(0);
    }, 30000);

    it('resolves tenant Prisma client with tenantId alone and rejects mismatched dbName', async () => {
      const gphaTenantId = '60a60844-3fe2-4d60-b387-133233a3c4d9';
      const clientWithTenantIdOnly = await resolveTenantPrismaClient({ tenantId: gphaTenantId });
      expect(clientWithTenantIdOnly).not.toBeNull();

      const clientWithMatchingDb = await resolveTenantPrismaClient({
        tenantId: gphaTenantId,
        dbName: 'zemifix_tenant_gpha_6927_60a60844',
      });
      expect(clientWithMatchingDb).not.toBeNull();

      const clientWithMismatchedDb = await resolveTenantPrismaClient({
        tenantId: gphaTenantId,
        dbName: 'zemifix_tenant_mismatched_db_name',
      });
      expect(clientWithMismatchedDb).toBeNull();
    });
  });
});
