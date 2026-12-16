import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import crypto from 'crypto';

const SECRET_KEY = new TextEncoder().encode(
  process.env.PLATFORM_SESSION_SECRET || 'dev-platform-session-secret-at-least-32-chars-long'
);

export function generatePlatformCsrfToken(jti: string): string {
  return crypto.createHmac('sha256', SECRET_KEY).update(jti).digest('hex');
}

export async function validatePlatformCsrf(req: NextRequest): Promise<boolean> {
  const method = req.method.toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) {
    return true;
  }

  const origin = req.headers.get('origin');
  const host = req.headers.get('host');
  const csrfHeader =
    req.headers.get('x-platform-csrf') ||
    req.headers.get('x-csrf-token') ||
    req.headers.get('csrf-token');

  // 1. Strict Origin-to-Host validation
  const isLocalhost = origin
    ? origin.startsWith('http://localhost:') ||
      origin.startsWith('https://localhost:') ||
      origin.startsWith('http://127.0.0.1:') ||
      origin.startsWith('https://127.0.0.1:')
    : false;
  const isHostMatch = origin && host ? origin.includes(host) : false;

  const originAllowed = !origin || isLocalhost || isHostMatch;
  if (!originAllowed) {
    if (process.env.NODE_ENV === 'development') {
      console.log(`[CSRF Diagnostic] Rejected: Untrusted Origin. Path: ${req.nextUrl.pathname}, Origin: ${origin}, Host: ${host}`);
    }
    return false;
  }

  if (!csrfHeader || csrfHeader.trim() === '') {
    if (process.env.NODE_ENV === 'development') {
      console.log(`[CSRF Diagnostic] Rejected: Missing CSRF Header. Path: ${req.nextUrl.pathname}`);
    }
    return false;
  }

  const pathname = req.nextUrl.pathname;

  // Pre-auth CSRF validation for pre-authentication endpoints
  const isPreAuthEndpoint =
    pathname.includes('/auth/login') ||
    pathname.includes('/auth/verify-login-otp') ||
    pathname.includes('/auth/mfa/enroll') ||
    pathname.includes('/auth/mfa/verify-enrollment');

  if (isPreAuthEndpoint) {
    const preAuthCookie = req.cookies.get('zemifix_platform_preauth_csrf')?.value;
    if (!preAuthCookie) {
      if (process.env.NODE_ENV === 'development') {
        console.log(`[CSRF Diagnostic] Rejected: Missing pre-auth cookie on ${pathname}`);
      }
      return false;
    }
    if (csrfHeader.length !== preAuthCookie.length) {
      if (process.env.NODE_ENV === 'development') {
        console.log(`[CSRF Diagnostic] Rejected: Pre-auth token length mismatch on ${pathname}`);
      }
      return false;
    }

    const isValid = crypto.timingSafeEqual(Buffer.from(csrfHeader), Buffer.from(preAuthCookie));
    if (!isValid && process.env.NODE_ENV === 'development') {
      console.log(`[CSRF Diagnostic] Rejected: Pre-auth token timingSafeEqual mismatch on ${pathname}`);
    }
    return isValid;
  }

  // Session-bound CSRF validation for authenticated platform mutations
  const token = req.cookies.get('zemifix_platform_session')?.value;
  if (!token) {
    if (process.env.NODE_ENV === 'development') {
      console.log(`[CSRF Diagnostic] Rejected: Missing platform session cookie on authenticated route ${pathname}`);
    }
    return false;
  }

  try {
    const { payload } = await jwtVerify(token, SECRET_KEY, {
      issuer: 'zemifix-platform',
      audience: 'zemifix:platform_admin',
    });

    const jti = payload.jti as string;
    if (!jti) return false;

    const expectedCsrf = generatePlatformCsrfToken(jti);
    if (csrfHeader.length !== expectedCsrf.length) {
      return false;
    }
    return crypto.timingSafeEqual(Buffer.from(csrfHeader), Buffer.from(expectedCsrf));
  } catch {
    if (process.env.NODE_ENV === 'development') {
      console.log(`[CSRF Diagnostic] Rejected: Session token verify error on ${pathname}`);
    }
    return false;
  }
}

export function csrfRejectResponse() {
  return NextResponse.json({ error: 'Forbidden: Strict Origin and valid session-bound CSRF token required' }, { status: 403 });
}
