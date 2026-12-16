import { SignJWT, jwtVerify } from 'jose';
import crypto from 'crypto';
import { hashOtpCode, verifyOtpHash } from './auth';

const SECRET_KEY = new Uint8Array(
  Buffer.from(process.env.PLATFORM_SESSION_SECRET || 'dev-platform-session-secret-at-least-32-chars-long')
);

// Typed globalThis singleton for pending MFA enrollments in development (prevents Map loss across Next.js HMR reloads)
const globalForMfaEnrollment = globalThis as unknown as {
  pendingEnrollmentsMap?: Map<string, { secret: string; expiresAt: number }>;
  pendingPlatformLoginOtpsMap?: Map<string, { otpHash: string; expiresAt: number; attempts: number }>;
};

const pendingEnrollments =
  globalForMfaEnrollment.pendingEnrollmentsMap ||
  new Map<string, { secret: string; expiresAt: number }>();

const pendingPlatformLoginOtps =
  globalForMfaEnrollment.pendingPlatformLoginOtpsMap ||
  new Map<string, { otpHash: string; expiresAt: number; attempts: number }>();

if (process.env.NODE_ENV !== 'production') {
  globalForMfaEnrollment.pendingEnrollmentsMap = pendingEnrollments;
  globalForMfaEnrollment.pendingPlatformLoginOtpsMap = pendingPlatformLoginOtps;
}

export async function signEnrollmentToken(adminId: string, email: string): Promise<string> {
  return await new SignJWT({
    adminId,
    email,
    purpose: 'mfa_enrollment',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer('zemifix-platform')
    .setAudience('zemifix:platform_enrollment')
    .setIssuedAt()
    .setExpirationTime('10m')
    .sign(SECRET_KEY);
}

export async function verifyEnrollmentToken(token: string): Promise<{ adminId: string; email: string } | null> {
  try {
    const { payload } = await jwtVerify(token, SECRET_KEY, {
      issuer: 'zemifix-platform',
      audience: 'zemifix:platform_enrollment',
    });
    if (payload.purpose !== 'mfa_enrollment' || !payload.adminId) {
      return null;
    }
    return { adminId: payload.adminId as string, email: payload.email as string };
  } catch {
    return null;
  }
}

export function setPendingEnrollment(adminId: string, secret: string): string {
  const existing = getPendingEnrollmentSecret(adminId);
  if (existing) {
    return existing;
  }
  const expiresAt = Date.now() + 10 * 60 * 1000; // 10 minutes
  pendingEnrollments.set(adminId, { secret, expiresAt });
  return secret;
}

export function getPendingEnrollmentSecret(adminId: string): string | null {
  const record = pendingEnrollments.get(adminId);
  if (!record || Date.now() > record.expiresAt) {
    pendingEnrollments.delete(adminId);
    return null;
  }
  return record.secret;
}

export function clearPendingEnrollment(adminId: string): void {
  pendingEnrollments.delete(adminId);
}

// ---------------------------------------------------------------------------
// Development-Only Platform Admin Login OTP Infrastructure
// ---------------------------------------------------------------------------

export function createPlatformAdminLoginOtpChallenge(adminId: string): { plainCode: string } {
  const plainCode = crypto.randomInt(100000, 999999).toString();
  const otpHash = hashOtpCode(plainCode);
  const expiresAt = Date.now() + 5 * 60 * 1000; // 5 minutes

  pendingPlatformLoginOtps.set(adminId, {
    otpHash,
    expiresAt,
    attempts: 0,
  });

  return { plainCode };
}

export type PlatformLoginOtpVerifyOutcome =
  | { status: 'valid' }
  | { status: 'wrong_code'; attemptsRemaining: number }
  | { status: 'exhausted' }
  | { status: 'expired' }
  | { status: 'not_found' };

export function verifyPlatformAdminLoginOtpChallenge(
  adminId: string,
  submittedCode: string
): PlatformLoginOtpVerifyOutcome {
  const record = pendingPlatformLoginOtps.get(adminId);
  const now = Date.now();

  if (!record) {
    return { status: 'not_found' };
  }

  if (now > record.expiresAt) {
    pendingPlatformLoginOtps.delete(adminId);
    return { status: 'expired' };
  }

  if (record.attempts >= 5) {
    pendingPlatformLoginOtps.delete(adminId);
    return { status: 'exhausted' };
  }

  const matches = verifyOtpHash(submittedCode.trim(), record.otpHash);
  record.attempts += 1;

  if (matches) {
    pendingPlatformLoginOtps.delete(adminId);
    return { status: 'valid' };
  }

  if (record.attempts >= 5) {
    pendingPlatformLoginOtps.delete(adminId);
    return { status: 'exhausted' };
  }

  return { status: 'wrong_code', attemptsRemaining: 5 - record.attempts };
}
