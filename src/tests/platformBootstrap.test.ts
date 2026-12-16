import { describe, it, expect, vi } from 'vitest';
import { platformBootstrapAdmin } from '@/src/lib/platformBootstrap';
import { logPlatformAudit } from '@/src/lib/platformAuditService';
import { hasPlatformPermission, requirePlatformPermission } from '@/src/lib/platformPermissions';
import { recoverPlatformAdminPassword } from '@/scripts/recover_platform_admin';

describe('ZemiFix Platform Super Administrator Bootstrap & RBAC Tests (Phase S1.6)', () => {
  it('1. Rejects weak or missing credentials during bootstrap', async () => {
    const res1 = await platformBootstrapAdmin({ name: 'Admin', email: '', password: 'short' });
    expect(res1.success).toBe(false);
    expect(res1.message).toContain('Invalid email or password');
  });

  it('2. Enforces explicit platform permissions without role-name bypasses', () => {
    const adminWithExplicitPerms = {
      id: 'admin-1',
      name: 'Super Admin',
      email: 'admin@zemifix.com',
      roleId: 'role-1',
      roleCode: 'SUPER_ADMIN',
      roleName: 'Platform Super Administrator',
      mfaEnabled: false,
      permissions: [
        { resource: 'tenant', action: 'create' },
        { resource: 'tenant', action: 'read' },
      ],
    };

    const adminWithoutPerms = {
      id: 'admin-2',
      name: 'Restricted Admin',
      email: 'restricted@zemifix.com',
      roleId: 'role-2',
      roleCode: 'CUSTOM',
      roleName: 'Custom Role',
      mfaEnabled: true,
      permissions: [],
    };

    // Explicit permission allowed
    expect(hasPlatformPermission(adminWithExplicitPerms, 'tenant', 'create')).toBe(true);
    expect(() => requirePlatformPermission(adminWithExplicitPerms, 'tenant', 'create')).not.toThrow();

    // Missing permission denied
    expect(hasPlatformPermission(adminWithExplicitPerms, 'tenant', 'suspend')).toBe(false);
    expect(() => requirePlatformPermission(adminWithExplicitPerms, 'tenant', 'suspend')).toThrow();

    // Admin without perms denied
    expect(hasPlatformPermission(adminWithoutPerms, 'tenant', 'read')).toBe(false);
    expect(() => requirePlatformPermission(adminWithoutPerms, 'tenant', 'read')).toThrow();
  });

  it('3. Supports transaction client participation in logPlatformAudit to prevent uncommitted foreign key errors', async () => {
    const mockTx = {
      platformAuditLog: {
        findFirst: vi.fn().mockResolvedValue({ checksum: 'mock-checksum' }),
        create: vi.fn().mockResolvedValue({ id: 'mock-audit-id' }),
      },
    };

    await logPlatformAudit({
      platformUserId: 'admin-id-123',
      action: 'PLATFORM_BOOTSTRAP_SUCCESS',
      targetResource: 'PlatformUser',
      outcome: 'SUCCESS',
      tx: mockTx,
    });

    expect(mockTx.platformAuditLog.findFirst).toHaveBeenCalled();
    expect(mockTx.platformAuditLog.create).toHaveBeenCalled();
  });

  it('4. Rejects recovery with passwords shorter than 12 characters', async () => {
    const res = await recoverPlatformAdminPassword({
      email: 'admin@zemifix.local',
      newPassword: 'short',
    });
    expect(res.success).toBe(false);
    expect(res.message).toContain('Minimum 12 characters required');
  });

  it('5. Rejects recovery for non-existent administrator emails', async () => {
    const res = await recoverPlatformAdminPassword({
      email: 'nonexistent-admin-999@zemifix.local',
      newPassword: 'ValidPassword2026!',
    });
    expect(res.success).toBe(false);
    expect(res.message).toContain('Account not found');
  });
});
