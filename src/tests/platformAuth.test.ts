import { describe, it, expect } from 'vitest';
import {
  hashPlatformPassword,
  verifyPlatformPassword,
  checkPlatformLoginRateLimit,
  generateBase32Secret,
  base32Encode,
  base32Decode,
  verifyTotpCode,
} from '@/src/lib/platformAuth';
import {
  setPendingEnrollment,
  getPendingEnrollmentSecret,
  clearPendingEnrollment,
} from '@/src/lib/platformMfaEnrollment';
import { hasPlatformPermission, requirePlatformPermission } from '@/src/lib/platformPermissions';

describe('ZemiFix Platform Authentication Foundation (S1.3)', () => {
  it('1. Verifies and hashes platform passwords correctly', async () => {
    const password = 'SecurePlatformAdminPassword123!';
    const hash = await hashPlatformPassword(password);
    expect(hash).not.toBe(password);

    const isValid = await verifyPlatformPassword(password, hash);
    expect(isValid).toBe(true);

    const isInvalid = await verifyPlatformPassword('WrongPassword', hash);
    expect(isInvalid).toBe(false);
  });

  it('2. Enforces login rate limiting', () => {
    const ipKey = 'test-ip-127.0.0.1';
    for (let i = 0; i < 5; i++) {
      expect(checkPlatformLoginRateLimit(ipKey)).toBe(true);
    }
    // 6th attempt should be rate limited
    expect(checkPlatformLoginRateLimit(ipKey)).toBe(false);
  });

  it('3. Enforces platform RBAC permission checks', () => {
    const superAdmin = {
      id: 'admin-1',
      name: 'Super Admin',
      email: 'super@zemifix.com',
      roleId: 'role-1',
      roleCode: 'SUPER_ADMIN',
      roleName: 'Super Administrator',
      mfaEnabled: true,
      permissions: [{ resource: '*', action: '*' }],
    };

    const regularAdmin = {
      id: 'admin-2',
      name: 'Support Admin',
      email: 'support@zemifix.com',
      roleId: 'role-2',
      roleCode: 'SUPPORT_ADMIN',
      roleName: 'Support Administrator',
      mfaEnabled: true,
      permissions: [{ resource: 'tenant', action: 'read' }],
    };

    // SuperAdmin bypasses
    expect(hasPlatformPermission(superAdmin, 'tenant', 'write')).toBe(true);
    expect(() => requirePlatformPermission(superAdmin, 'tenant', 'write')).not.toThrow();

    // Regular admin with read permission
    expect(hasPlatformPermission(regularAdmin, 'tenant', 'read')).toBe(true);
    expect(() => requirePlatformPermission(regularAdmin, 'tenant', 'read')).not.toThrow();

    // Regular admin without write permission
    expect(hasPlatformPermission(regularAdmin, 'tenant', 'write')).toBe(false);
    expect(() => requirePlatformPermission(regularAdmin, 'tenant', 'write')).toThrow();
  });

  it('4. Encodes and decodes Base32 according to RFC 4648 specification', () => {
    // RFC 4648 known test vectors
    const vectors = [
      { plain: '', expected: '' },
      { plain: 'f', expected: 'MY' },
      { plain: 'fo', expected: 'MZXQ' },
      { plain: 'foo', expected: 'MZXW6' },
      { plain: 'foobar', expected: 'MZXW6YTBOI' },
    ];

    for (const v of vectors) {
      const encoded = base32Encode(Buffer.from(v.plain));
      expect(encoded.replace(/=/g, '')).toBe(v.expected);

      const decoded = base32Decode(encoded);
      expect(decoded.toString('utf-8')).toBe(v.plain);
    }
  });

  it('5. Guarantees 100% round-trip byte equality for generated 20-byte TOTP secrets', () => {
    for (let i = 0; i < 50; i++) {
      const secret = generateBase32Secret(20);
      expect(secret.length).toBeGreaterThanOrEqual(32);

      const decoded = base32Decode(secret);
      expect(decoded.length).toBe(20);

      // Re-encoding decoded bytes reproduces exact secret
      const reEncoded = base32Encode(decoded);
      expect(reEncoded).toBe(secret);
    }
  });

  it('6. Rejects invalid or corrupted TOTP authentication codes', () => {
    const secret = generateBase32Secret(20);
    expect(verifyTotpCode(secret, '000000')).toBe(false);
    expect(verifyTotpCode(secret, 'abcdef')).toBe(false);
    expect(verifyTotpCode(secret, '')).toBe(false);
  });

  it('7. Guarantees QR-generation secret and stored verification secret are 100% identical', () => {
    const adminId = 'admin-mfa-test-123';
    clearPendingEnrollment(adminId);

    const secret = generateBase32Secret(20);
    const savedSecret = setPendingEnrollment(adminId, secret);

    expect(savedSecret).toBe(secret);
    expect(getPendingEnrollmentSecret(adminId)).toBe(secret);

    clearPendingEnrollment(adminId);
    expect(getPendingEnrollmentSecret(adminId)).toBeNull();
  });

  it('8. Enforces administrator isolation for pending MFA enrollment secrets', () => {
    const admin1 = 'admin-iso-1';
    const admin2 = 'admin-iso-2';

    clearPendingEnrollment(admin1);
    clearPendingEnrollment(admin2);

    const secret1 = generateBase32Secret(20);
    const secret2 = generateBase32Secret(20);

    setPendingEnrollment(admin1, secret1);
    setPendingEnrollment(admin2, secret2);

    expect(getPendingEnrollmentSecret(admin1)).toBe(secret1);
    expect(getPendingEnrollmentSecret(admin2)).toBe(secret2);
    expect(getPendingEnrollmentSecret(admin1)).not.toBe(secret2);

    clearPendingEnrollment(admin1);
    clearPendingEnrollment(admin2);
  });

  it('9. Enforces idempotency during repeated enrollment calls within challenge window', () => {
    const adminId = 'admin-idempotent-test-456';
    clearPendingEnrollment(adminId);

    const firstSecret = generateBase32Secret(20);
    const savedSecret1 = setPendingEnrollment(adminId, firstSecret);
    expect(savedSecret1).toBe(firstSecret);

    // Subsequent enrollment call with a newly generated secret returns the PRESERVED firstSecret
    const secondSecret = generateBase32Secret(20);
    const savedSecret2 = setPendingEnrollment(adminId, secondSecret);

    expect(savedSecret2).toBe(firstSecret);
    expect(savedSecret2).not.toBe(secondSecret);
    expect(getPendingEnrollmentSecret(adminId)).toBe(firstSecret);

    clearPendingEnrollment(adminId);
  });
});
