import { NextRequest, NextResponse } from 'next/server';
import { createPlatformSession } from '@/src/lib/platformAuth';
import { validatePlatformCsrf, csrfRejectResponse } from '@/src/lib/platformCsrf';
import {
  verifyEnrollmentToken,
  verifyPlatformAdminLoginOtpChallenge,
} from '@/src/lib/platformMfaEnrollment';
import { logPlatformAudit } from '@/src/lib/platformAuditService';

export async function POST(req: NextRequest) {
  if (!(await validatePlatformCsrf(req))) {
    return csrfRejectResponse();
  }

  const clientIp = req.headers.get('x-forwarded-for') || '127.0.0.1';

  try {
    const body = await req.json();
    const { enrollmentToken, totpCode, otpCode } = body;
    const submittedCode = (totpCode || otpCode || '').toString().trim();

    if (!enrollmentToken || !submittedCode || submittedCode.length !== 6) {
      return NextResponse.json(
        { error: 'Enrollment challenge token and 6-digit verification code are required.' },
        { status: 400 }
      );
    }

    const adminInfo = await verifyEnrollmentToken(enrollmentToken);
    if (!adminInfo) {
      return NextResponse.json(
        { error: 'Invalid or expired login challenge token. Please log in again.' },
        { status: 401 }
      );
    }

    const outcome = verifyPlatformAdminLoginOtpChallenge(adminInfo.adminId, submittedCode);

    if (outcome.status === 'valid') {
      // Create authenticated Platform Admin session
      const { token } = await createPlatformSession(adminInfo.adminId);

      await logPlatformAudit({
        platformUserId: adminInfo.adminId,
        action: 'PLATFORM_LOGIN_SUCCESS',
        targetResource: 'PlatformUser',
        outcome: 'SUCCESS',
        clientIp,
        payload: { email: adminInfo.email, method: 'PLATFORM_6_DIGIT_OTP' },
      });

      const res = NextResponse.json({
        success: true,
        message: 'Platform Super Administrator session authenticated.',
      });

      res.cookies.set({
        name: 'zemifix_platform_session',
        value: token,
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        path: '/',
        maxAge: 4 * 60 * 60, // 4 hours
      });

      return res;
    }

    await logPlatformAudit({
      platformUserId: adminInfo.adminId,
      action: 'PLATFORM_LOGIN_FAILED',
      targetResource: 'PlatformUser',
      outcome: 'FAILURE',
      clientIp,
      payload: { email: adminInfo.email, outcome: outcome.status },
    });

    if (outcome.status === 'wrong_code') {
      return NextResponse.json(
        { error: `Invalid verification code (${outcome.attemptsRemaining} attempts remaining).` },
        { status: 400 }
      );
    }

    if (outcome.status === 'exhausted') {
      return NextResponse.json(
        { error: 'Maximum verification attempts exceeded. Please log in again.' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Verification code expired or invalid. Please log in again.' },
      { status: 400 }
    );
  } catch (err: any) {
    return NextResponse.json({ error: err.message ?? 'Failed to verify OTP' }, { status: 500 });
  }
}
