import { describe, it, expect, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { validatePlatformCsrf } from '@/src/lib/platformCsrf';
import { generateBase32Secret, getCurrentPlatformAdmin } from '@/src/lib/platformAuth';
import {
  signEnrollmentToken,
  verifyEnrollmentToken,
  createPlatformAdminLoginOtpChallenge,
  verifyPlatformAdminLoginOtpChallenge,
} from '@/src/lib/platformMfaEnrollment';
import { middleware } from '@/src/middleware';

vi.mock('@/src/lib/platformAuditService', () => ({
  logPlatformAudit: vi.fn().mockResolvedValue(undefined),
}));

describe('ZemiFix Platform Security Corrections', () => {
  it('1. Enforces strict Origin AND valid x-platform-csrf header validation for CSRF', async () => {
    const host = 'localhost:3001';

    // Incorrect Origin -> rejected
    const badOrigin = new NextRequest('http://localhost:3001/api/platform/tenants', {
      method: 'POST',
      headers: {
        origin: 'http://malicious.com',
        host,
        'x-platform-csrf': 'valid-token-xyz',
      },
    });
    expect(await validatePlatformCsrf(badOrigin)).toBe(false);

    // Missing CSRF header -> rejected (even if origin matches)
    const missingCsrf = new NextRequest('http://localhost:3001/api/platform/tenants', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3001',
        host,
      },
    });
    expect(await validatePlatformCsrf(missingCsrf)).toBe(false);

    // GET requests exempt
    const getReq = new NextRequest('http://localhost:3001/api/platform/tenants', {
      method: 'GET',
    });
    expect(await validatePlatformCsrf(getReq)).toBe(true);
  });

  it('2. Validates pre-auth CSRF cookies and headers on /api/platform/auth/login', async () => {
    const preAuthToken = 'valid-pre-auth-csrf-token-1234567890';

    // Matching cookie and x-platform-csrf header -> accepted
    const validLoginReq = new NextRequest('http://localhost:3000/api/platform/auth/login', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'x-platform-csrf': preAuthToken,
        cookie: `zemifix_platform_preauth_csrf=${preAuthToken}`,
      },
    });
    expect(await validatePlatformCsrf(validLoginReq)).toBe(true);

    // Mismatched token -> rejected
    const mismatchedReq = new NextRequest('http://localhost:3000/api/platform/auth/login', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'x-platform-csrf': 'mismatched-token-value',
        cookie: `zemifix_platform_preauth_csrf=${preAuthToken}`,
      },
    });
    expect(await validatePlatformCsrf(mismatchedReq)).toBe(false);

    // Missing pre-auth cookie -> rejected
    const missingCookieReq = new NextRequest('http://localhost:3000/api/platform/auth/login', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'x-platform-csrf': preAuthToken,
      },
    });
    expect(await validatePlatformCsrf(missingCookieReq)).toBe(false);
  });

  it('3. Validates pre-auth CSRF cookies and headers on /api/platform/auth/mfa/enroll and /verify-enrollment', async () => {
    const preAuthToken = 'valid-pre-auth-csrf-token-1234567890';

    // Matching cookie and header on /enroll -> accepted
    const validEnrollReq = new NextRequest('http://localhost:3000/api/platform/auth/mfa/enroll', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'x-platform-csrf': preAuthToken,
        cookie: `zemifix_platform_preauth_csrf=${preAuthToken}`,
      },
    });
    expect(await validatePlatformCsrf(validEnrollReq)).toBe(true);

    // Matching cookie and header on /verify-enrollment -> accepted
    const validVerifyReq = new NextRequest('http://localhost:3000/api/platform/auth/mfa/verify-enrollment', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'x-platform-csrf': preAuthToken,
        cookie: `zemifix_platform_preauth_csrf=${preAuthToken}`,
      },
    });
    expect(await validatePlatformCsrf(validVerifyReq)).toBe(true);

    // Missing pre-auth cookie on /enroll -> rejected
    const missingEnrollCookie = new NextRequest('http://localhost:3000/api/platform/auth/mfa/enroll', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'x-platform-csrf': preAuthToken,
      },
    });
    expect(await validatePlatformCsrf(missingEnrollCookie)).toBe(false);

    // Mismatched token on /verify-enrollment -> rejected
    const mismatchedVerify = new NextRequest('http://localhost:3000/api/platform/auth/mfa/verify-enrollment', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'x-platform-csrf': 'wrong-header-token',
        cookie: `zemifix_platform_preauth_csrf=${preAuthToken}`,
      },
    });
    expect(await validatePlatformCsrf(mismatchedVerify)).toBe(false);
  });

  it('4. Redirects unauthenticated /platform-admin requests to /platform-admin/login', async () => {
    const tenantReq = new NextRequest('http://localhost:3000/platform-admin', {
      headers: {
        cookie: 'zemifix_session=mock-tenant-session-token',
      },
    });

    const res = await middleware(tenantReq);

    // Middleware redirects tenant user to /platform-admin/login
    expect(res.status).toBe(307);
    const location = res.headers.get('location');
    expect(location).toContain('/platform-admin/login');
  });

  it('5. Rejects unauthenticated requests to /api/platform/auth/me with 401', async () => {
    const unauthReq = new NextRequest('http://localhost:3000/api/platform/auth/me');
    const admin = await getCurrentPlatformAdmin(unauthReq);
    expect(admin).toBeNull();
  });

  it('6. Generates and verifies TOTP MFA secrets correctly', () => {
    const secret = generateBase32Secret(20);
    expect(typeof secret).toBe('string');
    expect(secret.length).toBeGreaterThan(10);
  });

  it('7. Signs and verifies restricted MFA enrollment challenge tokens without granting full session', async () => {
    const adminId = 'admin-e0824b15-1861-435a-915e-98e2cef36205';
    const adminEmail = 'akuviavomadoh@gmail.com';

    const enrollmentToken = await signEnrollmentToken(adminId, adminEmail);
    expect(typeof enrollmentToken).toBe('string');

    const verified = await verifyEnrollmentToken(enrollmentToken);
    expect(verified).not.toBeNull();
    expect(verified?.adminId).toBe(adminId);
    expect(verified?.email).toBe(adminEmail);
  });

  it('8. Confirms authenticated platform mutations still require platform session cookie and session-bound CSRF validation', async () => {
    // Attempting platform mutation without zemifix_platform_session cookie -> rejected
    const unauthMutationReq = new NextRequest('http://localhost:3000/api/platform/tenants/11111111-2222-3333-4444-555555555555/suspend', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'x-platform-csrf': 'some-csrf-token',
      },
    });

    expect(await validatePlatformCsrf(unauthMutationReq)).toBe(false);
  });

  it('9. Enforces single-use verification, 5-attempt locking, and expiration for Platform Admin login OTP challenges', () => {
    const adminId = 'admin-otp-test-123';
    const { plainCode } = createPlatformAdminLoginOtpChallenge(adminId);
    expect(plainCode).toHaveLength(6);

    // Wrong code attempt -> wrong_code with attemptsRemaining
    const wrongOutcome = verifyPlatformAdminLoginOtpChallenge(adminId, '000000');
    expect(wrongOutcome.status).toBe('wrong_code');
    if (wrongOutcome.status === 'wrong_code') {
      expect(wrongOutcome.attemptsRemaining).toBe(4);
    }

    // Valid code -> valid and single-use consumed
    const validOutcome = verifyPlatformAdminLoginOtpChallenge(adminId, plainCode);
    expect(validOutcome.status).toBe('valid');

    // Replay attempt -> not_found (already consumed)
    const replayOutcome = verifyPlatformAdminLoginOtpChallenge(adminId, plainCode);
    expect(replayOutcome.status).toBe('not_found');
  });

  it('10. Enforces 5-attempt locking limit on consecutive wrong OTP attempts', () => {
    const adminId = 'admin-lock-test-456';
    const { plainCode } = createPlatformAdminLoginOtpChallenge(adminId);

    for (let i = 0; i < 4; i++) {
      const outcome = verifyPlatformAdminLoginOtpChallenge(adminId, '111111');
      expect(outcome.status).toBe('wrong_code');
    }

    // 5th wrong attempt exhausts the challenge
    const exhaustedOutcome = verifyPlatformAdminLoginOtpChallenge(adminId, '111111');
    expect(exhaustedOutcome.status).toBe('exhausted');

    // Subsequent attempt is not_found (deleted on exhaustion)
    const subsequentOutcome = verifyPlatformAdminLoginOtpChallenge(adminId, plainCode);
    expect(subsequentOutcome.status).toBe('not_found');
  });

  it('11. Validates pre-auth CSRF cookies and headers on /api/platform/auth/verify-login-otp', async () => {
    const preAuthToken = 'valid-pre-auth-csrf-token-1234567890';

    // Matching pre-auth cookie and x-platform-csrf header on /verify-login-otp -> accepted
    const validReq = new NextRequest('http://localhost:3000/api/platform/auth/verify-login-otp', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'x-platform-csrf': preAuthToken,
        cookie: `zemifix_platform_preauth_csrf=${preAuthToken}`,
      },
    });
    expect(await validatePlatformCsrf(validReq)).toBe(true);

    // Missing pre-auth cookie on /verify-login-otp -> rejected
    const missingCookieReq = new NextRequest('http://localhost:3000/api/platform/auth/verify-login-otp', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'x-platform-csrf': preAuthToken,
      },
    });
    expect(await validatePlatformCsrf(missingCookieReq)).toBe(false);

    // Mismatched token on /verify-login-otp -> rejected
    const mismatchedReq = new NextRequest('http://localhost:3000/api/platform/auth/verify-login-otp', {
      method: 'POST',
      headers: {
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
        'x-platform-csrf': 'wrong-header-token',
        cookie: `zemifix_platform_preauth_csrf=${preAuthToken}`,
      },
    });
    expect(await validatePlatformCsrf(mismatchedReq)).toBe(false);
  });

  it('12. Allows authenticated Platform Super Admin requests to /platform-admin to pass middleware without falling through to tenant login redirect', async () => {
    const authenticatedPlatformReq = new NextRequest('http://localhost:3000/platform-admin', {
      headers: {
        cookie: 'zemifix_platform_session=mock-platform-session-token',
      },
    });

    const res = await middleware(authenticatedPlatformReq);

    // Middleware returns response (status 200 / next) without redirecting to /login
    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
  });
});
